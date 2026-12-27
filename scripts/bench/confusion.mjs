/**
 * Score tool use in a Pi session file or a `pi --mode json` event stream: each tool call with its
 * result bytes and the confusion signals, and per task the calls spent before the edited file is found.
 *
 * Both inputs carry the same messages: a session file as `message` entries (plus a compaction's
 * `systemMessage`), an event stream as `message_end` events. A codemode script's calls are in no message,
 * but an event stream also shows them as execution events, so they are scored there and not in a session
 * file. System messages declare the active tools; replaying their `toolsAdded`/`toolsRemoved` gives the tool set each call was made under.
 */
import { isAbsolute, relative, resolve } from "node:path";
import { getBashAntiPatternHint, pipelineHeads } from "../../src/bash-anti-pattern-hints.ts";
import { resolveToCwd } from "../../src/path-utils.ts";

const encoder = new TextEncoder();
// Pi refuses these calls before the tool runs (pi-ai utils/validation.js, the agent loop's tool lookup).
const REJECTED = /^(Invalid arguments for tool "|Validation failed for tool "|Tool "?[\w.-]+"? not found)/;
const SEARCH_TOOLS = new Set(["grep", "find", "ls", "ast_search"]);
const BASH_SEARCH = /(^|[\s|&;()])(grep|rg|find|fd|ls|tree)(?=$|[\s|&;()])/;
const MUTATING_TOOLS = new Set(["edit", "write"]);
/** Tools whose call, once it lands, has shown the model the file it names. */
const VIEW_TOOLS = new Set(["read", "edit", "write"]);
/** Why an `edit` was refused: Hashline's by its error code (src/ptc-error-codes.ts), the rest by their text. */
const EDIT_FAILURE_CODES = {
	"hash-mismatch": "anchor",
	"invalid-anchor": "anchor",
	"text-not-found": "text",
	"ambiguous-match": "text",
	"invalid-edit-variant": "arguments",
	"invalid-null": "arguments",
};
// A thrown error reaches the trace as its message alone, maybe behind a context-hygiene notice: Hashline's
// (src/hashline.ts, src/raw-argument-guard.ts) and Pi 1.5.2's edit (dist/core/tools/edit.js, edit-diff.js).
const EDIT_FAILURE_TEXTS = [
	["anchor", /^(Invalid line reference "|Line \d+ does not exist)/m],
	["text", /^(Could not find (the exact text|edits\[\d+\]) in |Found \d+ occurrences of )/m],
	["arguments", /^(Edit tool input is invalid|(edits\[\d+\]\.)?oldText must not be empty|Invalid [\w.[\]]+: expected )/m],
];

const textOf = (content) => typeof content === "string"
	? content
	: (content ?? []).filter((block) => block.type === "text").map((block) => block.text).join("\n");
/** Arguments as a key: keys sorted, nulls dropped, so `{a, b: null}` and `{a}` repeat each other. */
const argumentKey = (value) => JSON.stringify(value, (_key, inner) => inner && typeof inner === "object" && !Array.isArray(inner)
	? Object.fromEntries(Object.keys(inner).sort().filter((key) => inner[key] != null).map((key) => [key, inner[key]]))
	: inner);
export const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// shortcut: reads a session file in file order, not along its /tree branches, so a tool-set change on an abandoned branch
// carries over; 2 of 2524 corpus files branch and no score changed (2026-11-04), replay along parentId if branching grows.
function messagesOf(text) {
	let cwd = null;
	const messages = [];
	let moved = [];
	for (const line of text.split("\n")) {
		if (!line.trim()) continue;
		let entry;
		try { entry = JSON.parse(line); } catch { continue; }
		if (entry.type === "session") cwd ??= entry.cwd ?? null;
		else if (entry.type === "workspace_moved") moved = entry.changed;
		else if (entry.type === "message" || entry.type === "message_end") messages.push(entry.message);
		else if (entry.parentToolCallId && entry.type === "tool_execution_start") messages.push({ role: "assistant", content: [{ type: "toolCall", id: entry.toolCallId, name: entry.toolName, arguments: entry.args }] });
		else if (entry.parentToolCallId && entry.type === "tool_execution_end") messages.push({ role: "toolResult", toolCallId: entry.toolCallId, content: entry.result?.content, details: entry.result?.details, isError: entry.isError });
		else if (entry.type === "compaction" && entry.systemMessage) messages.push({ ...entry.systemMessage, checkpoint: true });
	}
	return { cwd, messages, moved };
}

/** A tool's `path` argument, where its results print paths from there; else null. */
const searchBaseOf = (tool, args) => (SEARCH_TOOLS.has(tool) && typeof args.path === "string" ? args.path : null);

/**
 * A test of whether a text names the file as given, absolute, or relative to the cwd with or without `./`; with `base`,
 * a search tool's `path` argument, also relative to it, as the tool prints its results (grep in src prints a.ts).
 */
function touches(cwd, given, base = null) {
	const target = cwd ? resolve(cwd, given) : given;
	const within = (from) => {
		const rel = relative(from, target);
		return rel && !rel.startsWith("..") && !isAbsolute(rel) ? rel : null;
	};
	const rel = cwd ? within(cwd) : null;
	const fromBase = cwd && base !== null ? within(resolve(cwd, base)) : null;
	const forms = [...new Set([given, target, ...(rel ? [rel, `./${rel}`] : []), ...(fromBase ? [fromBase] : [])])];
	// After the path: no name character, and no `.` running into another extension (src/a.ts.bak), though a full stop may end it.
	const pattern = new RegExp(`(^|[^\\w./-])(${forms.map(escapeRegExp).join("|")})(?![\\w/-]|\\.\\w)`);
	return (text) => pattern.test(text);
}

/** Score one session file or event stream. */
export function scoreSession(text) {
	const { cwd, messages } = messagesOf(text);
	const calls = [];
	const tasks = [];
	const byId = new Map();
	let activeTools = null;
	// shortcut: only edit and write end a search's redundancy; a mutating bash command does not, refine if it skews the count.
	let searches = new Set();
	let task = null;
	// Per file, by its resolved path: the reads so far, and once edited, the reads before its first edit.
	const reads = new Map();
	const editedFiles = new Map();

	const closeTask = () => {
		if (!task?.edit) return;
		const touched = touches(cwd, task.edit.path);
		const last = task.calls.indexOf(task.edit.entry);
		const found = task.calls.findIndex((entry, i) => i <= last && (touched(entry.argsText)
			|| (entry.searchBase === null ? touched : touches(cwd, task.edit.path, entry.searchBase))(entry.resultText)));
		// The edit itself touches its file, even where JSON escaping hides the path from the pattern.
		const index = found === -1 ? last : found;
		tasks.push({ editId: task.edit.entry.record.id, callsBeforeTouch: index, touchedBy: task.calls[index].record.tool });
	};

	for (const message of messages) {
		if (!message) continue;
		if (message.role === "system") {
			if (message.checkpoint || !activeTools) activeTools = new Set();
			// Removals first, as Pi replays them: a changed declaration is a removal plus an addition of the same name.
			for (const tool of message.toolsRemoved ?? []) activeTools.delete(tool.name);
			for (const tool of message.toolsAdded ?? []) activeTools.add(tool.name);
		} else if (message.role === "user") {
			closeTask();
			task = { calls: [], edit: null };
		} else if (message.role === "assistant") {
			for (const block of Array.isArray(message.content) ? message.content : []) {
				if (block.type !== "toolCall" || byId.has(block.id)) continue;
				const args = block.arguments ?? {};
				const command = block.name === "bash" && typeof args.command === "string" ? args.command : null;
				const isSearch = SEARCH_TOOLS.has(block.name) || (command !== null && BASH_SEARCH.test(pipelineHeads(command)));
				const key = `${block.name} ${argumentKey(args)}`;
				const record = {
					id: block.id,
					tool: block.name,
					resultBytes: null,
					error: false,
					rejected: false,
					editFailure: null,
					redundant: isSearch && searches.has(key),
					wrongTool: command !== null && activeTools ? getBashAntiPatternHint(command, [...activeTools]) : null,
					toolSetKnown: activeTools !== null,
				};
				if (isSearch) searches.add(key);
				if (MUTATING_TOOLS.has(block.name)) searches = new Set();
				calls.push(record);
				const entry = { record, argsText: JSON.stringify(args), resultText: "", searchBase: searchBaseOf(block.name, args) };
				byId.set(block.id, entry);
				const path = args.path ?? args.file_path;
				if (typeof path === "string" && (block.name === "read" || block.name === "edit")) {
					const file = cwd ? resolve(cwd, path) : path;
					if (block.name === "read") reads.set(file, (reads.get(file) ?? 0) + 1);
					else if (!editedFiles.has(file)) editedFiles.set(file, reads.get(file) ?? 0);
				}
				if (task) {
					task.calls.push(entry);
					if (block.name === "edit" && !task.edit && typeof path === "string") task.edit = { entry, path };
				}
			}
		} else if (message.role === "toolResult") {
			const entry = byId.get(message.toolCallId);
			if (!entry) continue;
			entry.resultText = textOf(message.content);
			entry.record.resultBytes = encoder.encode(entry.resultText).length;
			entry.record.error = message.isError === true;
			entry.record.rejected = entry.record.error && REJECTED.test(entry.resultText);
			if (entry.record.error && entry.record.tool === "edit") {
				const code = message.details?.ptcValue?.error?.code;
				entry.record.editFailure = entry.record.rejected ? "arguments"
					: code ? EDIT_FAILURE_CODES[code] ?? "other"
					: EDIT_FAILURE_TEXTS.find(([, pattern]) => pattern.test(entry.resultText))?.[0] ?? "other";
			}
		}
	}
	closeTask();
	return { cwd, calls, tasks, editedFiles: [...editedFiles].map(([path, readsBefore]) => ({ path, readsBefore })) };
}

/** The file a call of a view tool names, resolved as the tools do; null for another tool's call, or a path they refuse. */
function viewedFile(tool, args, cwd) {
	const path = args.path ?? args.file_path;
	if (typeof path !== "string" || !VIEW_TOOLS.has(tool)) return null;
	try { return resolveToCwd(path, cwd); } catch { return null; }
}

/**
 * Per fix of a long session, given each one's event stream in order, its stale-view edits: `edit` calls of a file that a
 * move between fixes (`workspace_moved`) changed after the session last read, edited or wrote it, whether refused,
 * landed or, at a timeout, neither. `named` marks one whose file another call had named since that move, so a search or
 * bash may have shown it as it now is.
 */
export function scoreStaleEdits(streams) {
	// Per file seen, by its resolved path: whether a move changed it since, and whether a call named it since that move.
	const seen = new Map();
	return streams.map((stream) => {
		const { cwd, messages, moved } = messagesOf(stream);
		for (const path of moved) {
			const file = resolve(cwd, path);
			if (seen.has(file)) seen.set(file, { stale: true, named: false });
		}
		const edits = [];
		const calls = new Map();
		for (const message of messages) {
			if (message?.role === "assistant") {
				for (const { type, id, name, arguments: args = {} } of Array.isArray(message.content) ? message.content : []) {
					if (type !== "toolCall") continue;
					const file = viewedFile(name, args, cwd);
					const call = { file, argsText: JSON.stringify(args), searchBase: searchBaseOf(name, args), edit: null };
					calls.set(id, call);
					if (name !== "edit" || !seen.get(file)?.stale) continue;
					call.edit = { path: relative(cwd, file), outcome: null, named: seen.get(file).named };
					edits.push(call.edit);
				}
			} else if (message?.role === "toolResult" && calls.has(message.toolCallId)) {
				const { file, argsText, searchBase, edit } = calls.get(message.toolCallId);
				if (edit) edit.outcome = message.isError ? "refused" : "landed";
				if (file && !message.isError) seen.set(file, { stale: false, named: false });
				for (const [path, view] of seen) {
					if (view.stale) view.named ||= touches(cwd, path)(argsText) || touches(cwd, path, searchBase)(textOf(message.content));
				}
			}
		}
		return edits;
	});
}

/** Nearest-rank percentile of sorted numbers. */
const percentile = (sorted, p) => sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
const percentiles = (values) => {
	if (!values.length) return null;
	const sorted = [...values].sort((a, b) => a - b);
	return { p50: percentile(sorted, 50), p90: percentile(sorted, 90), p99: percentile(sorted, 99) };
};

/** Total scored sessions per tool. A call whose id an earlier session already holds (a fork's copied history) counts once. */
export function summarizeCorpus(scored) {
	const seen = new Set();
	const tools = new Map();
	const wrongTool = {};
	const touchCounts = [];
	const touchedBy = {};
	let calls = 0;
	let duplicates = 0;
	let unknownToolSet = 0;
	for (const session of scored) {
		const fresh = new Set();
		for (const call of session.calls) {
			if (seen.has(call.id)) { duplicates++; continue; }
			seen.add(call.id);
			fresh.add(call.id);
			calls++;
			if (!call.toolSetKnown) unknownToolSet++;
			const row = tools.get(call.tool) ?? { name: call.tool, calls: 0, errors: 0, rejected: 0, redundant: 0, wrongTool: 0, sizes: [] };
			tools.set(call.tool, row);
			row.calls++;
			row.errors += Number(call.error);
			row.rejected += Number(call.rejected);
			row.redundant += Number(call.redundant);
			if (call.resultBytes !== null) row.sizes.push(call.resultBytes);
			if (call.wrongTool) {
				row.wrongTool++;
				wrongTool[call.wrongTool] = (wrongTool[call.wrongTool] ?? 0) + 1;
			}
		}
		for (const task of session.tasks) {
			if (!fresh.has(task.editId)) continue;
			touchCounts.push(task.callsBeforeTouch);
			touchedBy[task.touchedBy] = (touchedBy[task.touchedBy] ?? 0) + 1;
		}
	}
	return {
		sessions: scored.length,
		calls,
		duplicates,
		unknownToolSet,
		tools: [...tools.values()]
			.sort((a, b) => b.calls - a.calls)
			.map(({ sizes, ...row }) => ({ ...row, bytes: sizes.length ? { ...percentiles(sizes), total: sizes.reduce((sum, size) => sum + size, 0) } : null })),
		wrongTool,
		tasks: { count: touchCounts.length, callsBeforeTouch: percentiles(touchCounts), touchedBy },
	};
}
