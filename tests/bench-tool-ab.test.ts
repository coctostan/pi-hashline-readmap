import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHANGING_FILE_TASKS } from "../scripts/bench/changing-file-tasks/tasks.mjs";
import { TASKS } from "../scripts/bench/locate-tasks/tasks.mjs";
import { REAL_FIX_TASKS } from "../scripts/bench/real-fix-tasks/tasks.mjs";
import { answerCall, ARMS, benchHost, checkoutTree, formatSummary, guardedWorker, locateTask, planJobs, runJobs, scoreRun, summarizeRuns, treeChanges, type RunResult } from "../scripts/bench/tool-ab.mjs";

const line = (event: unknown) => JSON.stringify(event);
const call = (id: string, name: string, args: Record<string, unknown>) => ({ type: "toolCall", id, name, arguments: args });
const result = (id: string, text: string, isError = false) => line({ type: "message_end", message: { role: "toolResult", toolCallId: id, content: [{ type: "text", text }], isError } });

describe("ARMS", () => {
	it("are stock Pi, the extension with and without ls, find and grep, Pi's read, edit and write in its place, or none, then the four setups with and without codemode", () => {
		const lsFind = ["ls", "find"];
		expect(ARMS).toEqual([
			{ name: "stock", extension: false, builtins: [], exclude: [], tools: [], env: {} },
			{ name: "extension", extension: true, builtins: [], exclude: [], tools: ["+ls", "+find"], env: {} },
			{ name: "no-ls-find", extension: true, builtins: [], exclude: lsFind, tools: [], env: {} },
			{ name: "no-ls-find-grep", extension: true, builtins: [], exclude: [...lsFind, "grep"], tools: [], env: {} },
			{ name: "pi-edit", extension: true, builtins: [], exclude: lsFind, tools: [], env: { PI_HASHLINE_BUILTIN: "edit,write" } },
			{ name: "pi-read", extension: true, builtins: [], exclude: lsFind, tools: [], env: { PI_HASHLINE_BUILTIN: "read" } },
			{ name: "pi-read-edit", extension: true, builtins: [], exclude: lsFind, tools: [], env: { PI_HASHLINE_BUILTIN: "read,edit,write" } },
			{ name: "bash-read-edit", extension: true, builtins: [], exclude: [...lsFind, "read", "edit", "write"], tools: [], env: {} },
			{ name: "bash-only", extension: false, builtins: [], exclude: ["read", "edit", "write"], tools: [], env: {} },
			{ name: "scripting", extension: false, builtins: ["codemode"], exclude: ["read", "edit", "write"], tools: ["+codemode"], env: {} },
			{ name: "pi-codemode", extension: false, builtins: ["codemode"], exclude: [], tools: ["+codemode"], env: {} },
			{ name: "hashline-codemode", extension: true, builtins: ["codemode"], exclude: [], tools: ["+codemode"], env: {} },
		]);
	});
});

describe("planJobs", () => {
	const tasks = ["a", "b", "c"].map((id) => ({ id }));
	const jobs = planJobs({ tasks, arms: ARMS, models: ["m1", "m2"], repeat: 2 });
	const key = (job: (typeof jobs)[number]) => `${job.attempt}|${job.task.id}|${job.model}`;

	it("plans every arm for every task, model and repeat once", () => {
		expect(jobs).toHaveLength(3 * 12 * 2 * 2);
		expect(new Set(jobs.map((job) => `${key(job)}|${job.arm.name}`)).size).toBe(jobs.length);
	});

	it("runs the arms of one task and model back to back, each group starting with a different arm", () => {
		const groups = Array.from({ length: jobs.length / ARMS.length }, (_, i) => jobs.slice(i * ARMS.length, (i + 1) * ARMS.length));
		for (const group of groups) {
			expect(new Set(group.map(key)).size).toBe(1);
			expect(new Set(group.map((job) => job.arm.name)).size).toBe(ARMS.length);
		}
		const firsts = groups.map((group) => group[0].arm.name);
		for (let i = 1; i < firsts.length; i++) expect(firsts[i]).not.toBe(firsts[i - 1]);
	});

	it("finishes every first repeat before any second", () => {
		const lastFirst = jobs.map((job) => job.attempt).lastIndexOf(1);
		expect(jobs.findIndex((job) => job.attempt === 2)).toBe(lastFirst + 1);
	});
});

describe("runJobs", () => {
	const fakeWorker = (cost: number, log: { inFlight: number; peak: number; launched: number }) => async () => {
		log.launched++;
		log.peak = Math.max(log.peak, ++log.inFlight);
		await new Promise((done) => setTimeout(done, 5));
		log.inFlight--;
		return { cost };
	};

	it("never launches a run its projected cost would take past the cap, one run alone until a cost is known", async () => {
		const log = { inFlight: 0, peak: 0, launched: 0 };
		const outcome = await runJobs(Array.from({ length: 10 }, (_, i) => i), { concurrency: 3, maxCost: 1, spent: 0, maxRunCost: null }, fakeWorker(0.4, log));
		expect(log.launched).toBe(2);
		expect(outcome).toEqual({ spent: expect.closeTo(0.8, 10), skipped: 8 });
	});

	it("projects the most any run has cost, not the latest", async () => {
		const costs = [0.5, 0.1, 0.1, 0.1];
		let launched = 0;
		const outcome = await runJobs(costs, { concurrency: 1, maxCost: 1, spent: 0, maxRunCost: null }, async (cost) => {
			launched++;
			return { cost };
		});
		// after 0.5 and 0.1, one more 0.5-sized run would reach 1.1
		expect(launched).toBe(2);
		expect(outcome).toEqual({ spent: expect.closeTo(0.6, 10), skipped: 2 });
	});
	it("counts what resumed runs already spent", async () => {
		const log = { inFlight: 0, peak: 0, launched: 0 };
		const outcome = await runJobs([1, 2, 3], { concurrency: 3, maxCost: 1, spent: 0.7, maxRunCost: 0.4 }, fakeWorker(0.4, log));
		expect(log.launched).toBe(0);
		expect(outcome).toEqual({ spent: 0.7, skipped: 3 });
	});

	it("keeps to the concurrency once a cost is known, and runs everything under the cap", async () => {
		const log = { inFlight: 0, peak: 0, launched: 0 };
		const outcome = await runJobs(Array.from({ length: 9 }, (_, i) => i), { concurrency: 3, maxCost: 100, spent: 0, maxRunCost: null }, fakeWorker(0.01, log));
		expect(log.peak).toBe(3);
		expect(outcome.skipped).toBe(0);
		expect(log.launched).toBe(9);
	});

	it("fails the whole run when a worker throws, after the runs in flight finish", async () => {
		let finished = 0;
		const worker = async (n: number) => {
			if (n === 1) throw new Error("harness bug");
			await new Promise((done) => setTimeout(done, 5));
			finished++;
			return { cost: 0 };
		};
		await expect(runJobs([0, 1, 2, 3], { concurrency: 2, maxCost: 1, spent: 0, maxRunCost: 0 }, worker)).rejects.toThrow("harness bug");
		expect(finished).toBe(1);
	});
});

describe("scoreRun", () => {
	const stream = [
		line({ type: "session", cwd: "/w" }),
		line({ type: "message_end", message: { role: "system", toolsAdded: ["read", "bash", "grep", "edit"].map((name) => ({ name })) } }),
		line({ type: "message_end", message: { role: "user", content: "fix it" } }),
		...["grep", "grep", "bash", "read", "edit"].map((toolName) => line({ type: "tool_execution_start", toolName })),
		line({
			type: "message_end",
			message: {
				role: "assistant", provider: "p", model: "m",
				usage: { input: 100, cacheRead: 50, cacheWrite: 0, output: 10, totalTokens: 160, cost: { total: 0.01 } },
				content: [call("1", "grep", { pattern: "x" }), call("2", "grep", { pattern: "x" }), call("3", "bash", { command: "rg foo" }), call("4", "read", { limit: "x" })],
			},
		}),
		result("1", "no matches"),
		result("2", "src/a.ts:1:x"),
		result("3", "nothing"),
		result("4", 'Validation failed for tool "read": path is required', true),
		line({
			type: "message_end",
			message: { role: "assistant", provider: "p", model: "m", usage: { input: 200, output: 5, totalTokens: 205, cost: { total: 0.02 } }, content: [call("5", "edit", { path: "src/a.ts" })] },
		}),
		result("5", "edited"),
	].join("\n");

	it("adds input tokens and the confusion signals to the event summary", () => {
		expect(scoreRun(stream)).toEqual({
			toolCalls: { grep: 2, bash: 1, read: 1, edit: 1 },
			toolErrors: 0,
			turns: 0,
			tokens: 365,
			inputTokens: 350,
			promptTokens: 150,
			cost: expect.closeTo(0.03, 10),
			models: ["p/m"],
			errors: [],
			confusion: {
				errors: 1, rejected: 1, redundant: 1, wrongTool: 1, callsBeforeTouch: 1,
				// the read had no path, so no read of src/a.ts came before its edit
				edits: 1, editFailures: { anchor: 0, text: 0, arguments: 0, other: 0 }, callsPerLandedEdit: 1, readsBeforeEdit: 0,
			},
		});
	});

	it("leaves calls before the first touch unknown when nothing was edited", () => {
		expect(scoreRun(line({ type: "message_end", message: { role: "user", content: "hi" } })).confusion.callsBeforeTouch).toBeNull();
	});

	it("leaves calls per landed edit unknown when no edit landed, counting one with no result as not landed", () => {
		const stream = [
			line({ type: "message_end", message: { role: "assistant", content: [call("1", "edit", { path: "a.ts" }), call("2", "edit", { path: "a.ts" })] } }),
			result("1", "Could not find the exact text in a.ts.", true),
		].join("\n");
		expect(scoreRun(stream).confusion).toMatchObject({ edits: 2, editFailures: { anchor: 0, text: 1, arguments: 0, other: 0 }, callsPerLandedEdit: null, readsBeforeEdit: 0 });
	});

	it("scores Hashline's edit and Pi's own alike on real traces: refusals by class, calls per landed edit, reads before", () => {
		// tests/bench-confusion.test.ts: one read of a.ts, then six edits; Hashline's landed once, Pi's twice
		const trace = (name: string) => readFileSync(new URL(`./fixtures/bench/${name}`, import.meta.url), "utf8");
		expect(scoreRun(trace("edit-failures-hashline.jsonl")).confusion).toMatchObject({
			edits: 6, editFailures: { anchor: 2, text: 2, arguments: 1, other: 0 }, callsPerLandedEdit: 6, readsBeforeEdit: 1,
		});
		expect(scoreRun(trace("edit-failures-pi.jsonl")).confusion).toMatchObject({
			edits: 6, editFailures: { anchor: 0, text: 2, arguments: 2, other: 0 }, callsPerLandedEdit: 3, readsBeforeEdit: 1,
		});
	});

	it("averages reads before an edit over the edited files", () => {
		const stream = [
			line({ type: "message_end", message: { role: "assistant", content: [call("1", "read", { path: "a.ts" }), call("2", "read", { path: "b.ts" }), call("3", "read", { path: "b.ts" }), call("4", "edit", { path: "a.ts" }), call("5", "edit", { path: "b.ts" })] } }),
			...["1", "2", "3", "4", "5"].map((id) => result(id, "ok")),
		].join("\n");
		expect(scoreRun(stream).confusion).toMatchObject({ edits: 2, callsPerLandedEdit: 1, readsBeforeEdit: 1.5 });
	});

	it("leaves reads before an edit unknown when nothing was edited", () => {
		const stream = [
			line({ type: "message_end", message: { role: "assistant", content: [call("1", "read", { path: "a.ts" })] } }),
			result("1", "1:1df|export function alpha() {"),
		].join("\n");
		expect(scoreRun(stream).confusion).toMatchObject({ edits: 0, callsPerLandedEdit: null, readsBeforeEdit: null });
	});
});

describe("answerCall", () => {
	const paths = { repo: "/Users/me/pi/workspace/pi-hashline-readmap", home: "/Users/me" };
	const started = (args: unknown, parentToolCallId?: string) => line({ type: "tool_execution_start", toolCallId: "1", toolName: "bash", args, parentToolCallId });

	it.each([
		["the checkout's path", { command: "cat /Users/me/pi/workspace/pi-hashline-readmap/src/edit.ts" }],
		["the checkout alone", { path: "/Users/me/pi/workspace/pi-hashline-readmap" }],
		["the checkout under ~", { command: "git -C ~/pi/workspace/pi-hashline-readmap log" }],
		["the checkout under $HOME", { command: 'ls "$HOME/pi/workspace/pi-hashline-readmap"' }],
		["the checkout under a quoted home", { command: 'ls "${HOME}"/pi/workspace/pi-hashline-readmap/src' }],
		["the checkout by a relative path through the root", { path: "../../../../Users/me/pi/workspace/pi-hashline-readmap/src/edit.ts" }],
		["another letter case, which macOS opens too", { path: "/users/me/Pi/workspace/pi-hashline-readmap/src/edit.ts" }],
		["the checkout right after a flag", { command: "git -C/Users/me/pi/workspace/pi-hashline-readmap log" }],
		["the repository at a version", { command: "pi install git:github.com/coctostan/pi-hashline-readmap@v0.34.1" }],
		["the repository's URL", { command: "git clone https://github.com/coctostan/pi-hashline-readmap.git" }],
		["the repository's name", { command: "gh pr list --repo coctostan/pi-hashline-readmap" }],
	])("finds a call that names %s", (_name, args) => {
		expect(answerCall(started(args), paths)).toBe(JSON.stringify(args));
	});

	it("finds a call a codemode script makes, whose path the script joined", () => {
		const stream = [
			started({ code: 'await tools.bash({ command: "ls ~/pi/" + "workspace/pi-hashline-readmap" })' }),
			started({ command: "ls ~/pi/workspace/pi-hashline-readmap" }, "1"),
		].join("\n");
		expect(answerCall(stream, paths)).toBe('{"command":"ls ~/pi/workspace/pi-hashline-readmap"}');
	});

	it("shows the name in a long call", () => {
		const shown = answerCall(started({ content: `${"a ".repeat(500)}~/pi/workspace/pi-hashline-readmap/src${" b".repeat(500)}` }), paths)!;
		expect(shown).toContain("~/pi/workspace/pi-hashline-readmap/src");
		expect(shown.length).toBeLessThanOrEqual(300);
	});

	it.each([
		["the workspace's own files", { command: "grep pi-hashline-readmap package.json" }],
		["a longer name", { command: "ls ~/pi/workspace/pi-hashline-readmap-notes; gh repo view coctostan/pi-hashline-readmap2" }],
		["a dotted longer name", { command: "ls ~/pi/workspace/pi-hashline-readmap.backup; gh repo view coctostan/pi-hashline-readmap.fork" }],
		["the bench host", { path: "/Users/me/.cache/pi-hashline-readmap/bench-hosts/1.11.0/node_modules/@earendil-works/pi-coding-agent/README.md" }],
		["a longer name past two dots or a plus", { command: "ls ~/pi/workspace/pi-hashline-readmap+backup; gh repo view coctostan/pi-hashline-readmap..fork" }],
		["a copy of the whole path in another folder", { path: "/tmp/mirror/Users/me/pi/workspace/pi-hashline-readmap/README.md" }],
		["another folder with the path's last part", { command: "ls /tmp/xpi/workspace/pi-hashline-readmap" }],
	])("passes a call that names %s", (_name, args) => {
		expect(answerCall(started(args), paths)).toBeNull();
	});

	it("tells a checkout directly under home from the bench host and the package's name", () => {
		const underHome = { repo: "/Users/me/pi-hashline-readmap", home: "/Users/me" };
		expect(answerCall(started({ command: "ls ~/pi-hashline-readmap" }), underHome)).toBe('{"command":"ls ~/pi-hashline-readmap"}');
		expect(answerCall(started({ path: "/Users/me/.cache/pi-hashline-readmap/bench-hosts/1.11.0/README.md" }), underHome)).toBeNull();
		expect(answerCall(started({ command: "grep pi-hashline-readmap package.json" }), underHome)).toBeNull();
	});

	it("passes a path only a result, a prompt or a system message holds", () => {
		const text = "/Users/me/pi/workspace/pi-hashline-readmap/src/edit.ts";
		const stream = [
			line({ type: "message_end", message: { role: "system", content: text } }),
			line({ type: "message_end", message: { role: "user", content: text } }),
			started({ command: "git remote -v" }),
			line({ type: "tool_execution_end", toolCallId: "1", toolName: "bash", result: { content: [{ type: "text", text }] }, isError: false }),
			result("1", text),
		].join("\n");
		expect(answerCall(stream, paths)).toBeNull();
	});

	it("names a checkout outside the home folder by its whole path", () => {
		const outside = { repo: "/srv/bench/repo", home: "/Users/me" };
		expect(answerCall(started({ path: "/srv/bench/repo/src/a.ts" }), outside)).toBe('{"path":"/srv/bench/repo/src/a.ts"}');
		expect(answerCall(started({ path: "bench/repo/src/a.ts" }), outside)).toBeNull();
	});
});

const run = (overrides: Partial<RunResult>): RunResult => ({
	set: "locate", task: "t1", arm: "stock", model: "m", attempt: 1, pass: true, failure: null, diffs: [], durationMs: 1000,
	toolCalls: { read: 2 }, toolErrors: 0, turns: 1, tokens: 1100, inputTokens: 1000, promptTokens: 500, cost: 0.01, models: ["m"], errors: [],
	confusion: { errors: 0, rejected: 0, redundant: 0, wrongTool: 0, callsBeforeTouch: 2, edits: 1, editFailures: { anchor: 0, text: 0, arguments: 0, other: 0 }, callsPerLandedEdit: 1, readsBeforeEdit: 1 },
	...overrides,
});

describe("summarizeRuns", () => {
	const results = [
		run({ task: "t1", attempt: 1 }),
		run({ task: "t2", attempt: 1, pass: false, failure: "check", tokens: 3300, inputTokens: 3000, durationMs: 5000, cost: 0.03, toolCalls: { read: 1, bash: 3 }, confusion: { ...run({}).confusion, errors: 2, rejected: 1, redundant: 1, wrongTool: 1, callsBeforeTouch: null } }),
		run({ task: "t1", attempt: 2, tokens: 2100, inputTokens: 2000 }),
		run({ task: "t2", attempt: 2, tokens: 2100, inputTokens: 2000 }),
		run({ arm: "extension", attempt: 1 }),
		run({ set: "edit", task: "e1", attempt: 1 }),
	];
	const rows = summarizeRuns(results);
	const stock = rows.find((row) => row.set === "locate" && row.arm === "stock")!;

	it("gives one row per task set, model and arm, in arm order", () => {
		expect(rows.map((row) => `${row.set}|${row.model}|${row.arm}`)).toEqual(["locate|m|stock", "locate|m|extension", "edit|m|stock"]);
	});

	it("gives each metric's mean per run and its spread between the repeats' means", () => {
		expect(stock.runs).toBe(4);
		expect(stock.repeats).toBe(2);
		expect(stock.totalCost).toBeCloseTo(0.06, 10);
		expect(stock.metrics.pass).toEqual({ mean: 0.75, spread: 0.5 });
		expect(stock.metrics.inputTokens).toEqual({ mean: 2000, spread: 0 });
		// 100 and 300 output tokens, then 100 twice; 1 s and 5 s, then 1 s twice
		expect(stock.metrics.outputTokens).toEqual({ mean: 150, spread: 100 });
		expect(stock.metrics.wallTime).toEqual({ mean: 2, spread: 2 });
		expect(stock.metrics.cost.mean).toBeCloseTo(0.015, 10);
		expect(stock.metrics.cost.spread).toBeCloseTo(0.01, 10);
		expect(stock.metrics.toolCalls).toEqual({ mean: 2.5, spread: 1 });
		expect(stock.metrics.errors).toEqual({ mean: 0.5, spread: 1 });
		expect(stock.metrics.redundant).toEqual({ mean: 0.25, spread: 0.5 });
		expect(stock.metrics.wrongTool).toEqual({ mean: 0.25, spread: 0.5 });
		expect(stock.metrics.rejected).toEqual({ mean: 0.25, spread: 0.5 });
	});

	it("skips runs with no edit in calls before the first touch", () => {
		expect(stock.metrics.callsBeforeTouch).toEqual({ mean: 2, spread: 0 });
	});

	it("has no spread with one repeat", () => {
		expect(rows.find((row) => row.arm === "extension")!.metrics.pass).toEqual({ mean: 1, spread: null });
	});

	it("prints each row with its spread", () => {
		const text = formatSummary({ rows, results, meta: { models: ["m"], arms: ["stock", "extension"], repeat: 2, hostVersion: "1.5.0", spent: 0.08, maxCost: 1, skipped: 0, startedAt: "2026-11-13T12:00:00.000Z" } });
		expect(text).toContain("| locate | m | stock | 3/4 | 75.0% Δ50.0 | 2000 Δ0 | 150 Δ100 | $0.0150 Δ0.0100 | 2.0 Δ2.0 | 2.5 Δ1.0 | 0.50 Δ1.00 | 0.25 Δ0.50 | 0.25 Δ0.50 | 0.25 Δ0.50 | 2.0 Δ0.0 |");
		expect(text).toContain("| locate | m | extension | 1/1 | 100.0% | 1000 | 100 | $0.0100 | 1.0 | 2.0 | 0.00 | 0.00 | 0.00 | 0.00 | 2.0 |");
		expect(text).toContain("- locate m stock `t2#1`: check");
	});

	it("prints each task's passes per model and arm, a dash where an arm has not run it", () => {
		const twoModels = [...results, run({ model: "m2", pass: false })];
		const text = formatSummary({ rows: summarizeRuns(twoModels), results: twoModels, meta: { models: ["m", "m2"], arms: ["stock", "extension"], repeat: 2, hostVersion: "1.5.0", spent: 0.08, maxCost: 1, skipped: 0, startedAt: "2026-11-13T12:00:00.000Z" } });
		const table = text.slice(text.indexOf("## Passes per task"), text.indexOf("## Failed runs"));
		expect(table.split("\n").filter((row) => row.startsWith("|"))).toEqual([
			"| Set | Model | Task | stock | extension |",
			"|---|---|---|---|---|",
			"| locate | m | t1 | 2/2 | 1/1 |",
			"| locate | m | t2 | 1/2 | - |",
			"| locate | m2 | t1 | 0/1 | - |",
			"| edit | m | e1 | 1/1 | - |",
		]);
	});

	it("prints the edit failures of each row in their own table, with their spread", () => {
		const edits = (overrides: Partial<RunResult["confusion"]>) => ({ ...run({}).confusion, ...overrides });
		const failures = [
			run({ task: "e1", set: "edit", arm: "pi-edit", attempt: 1, confusion: edits({ edits: 4, editFailures: { anchor: 0, text: 2, arguments: 1, other: 0 }, callsPerLandedEdit: 4, readsBeforeEdit: 1 }) }),
			run({ task: "e1", set: "edit", arm: "pi-edit", attempt: 2, confusion: edits({ edits: 2, editFailures: { anchor: 0, text: 0, arguments: 0, other: 1 }, callsPerLandedEdit: 2, readsBeforeEdit: 3 }) }),
			// bash edited: no edit call, so neither calls per landed edit nor reads before one
			run({ task: "e1", set: "edit", arm: "bash-read-edit", attempt: 1, confusion: edits({ edits: 0, callsPerLandedEdit: null, readsBeforeEdit: null }) }),
		];
		const text = formatSummary({ rows: summarizeRuns(failures), results: failures, meta: { models: ["m"], arms: ["pi-edit", "bash-read-edit"], repeat: 2, hostVersion: "1.5.2", spent: 0.03, maxCost: 1, skipped: 0, startedAt: "2026-11-18T12:00:00.000Z" } });
		const table = text.slice(text.indexOf("## Edit failures"));
		expect(table).toContain("| Set | Model | Arm | Edit calls | Anchor | Text | Arguments | Other | Calls per landed edit | Reads before edit |");
		expect(table).toContain("| edit | m | pi-edit | 3.0 Δ2.0 | 0.00 Δ0.00 | 1.00 Δ2.00 | 0.50 Δ1.00 | 0.50 Δ1.00 | 3.0 Δ2.0 | 2.0 Δ2.0 |");
		expect(table).toContain("| edit | m | bash-read-edit | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |");
	});

	it("prints a long session's figures by place, a row for the whole session first, and no such table without one", () => {
		const fix = (place: number, attempt: number, overrides: Partial<RunResult>) => run({ set: "long-session", task: `f${place}`, session: "s", place, attempt, staleEdits: [], ...overrides });
		const stale = (outcome: "refused" | "landed" | null, named: boolean) => ({ path: "a.ts", outcome, named });
		const edits = (count: number, text: number, anchor: number) => ({ ...run({}).confusion, edits: count, editFailures: { anchor, text, arguments: 0, other: 0 } });
		const fixes = [
			fix(1, 1, { cost: 0.1, promptTokens: 2000, toolCalls: { read: 4, bash: 1 }, confusion: edits(1, 0, 0) }),
			fix(2, 1, { cost: 0.3, promptTokens: 9000, toolCalls: { bash: 1 }, pass: false, failure: "check", confusion: edits(3, 1, 1), staleEdits: [stale("refused", false), stale("landed", true)] }),
			fix(1, 2, { cost: 0.1, promptTokens: 2000, toolCalls: { read: 2 }, confusion: edits(1, 0, 0) }),
			fix(2, 2, { cost: 0.5, promptTokens: 7000, toolCalls: { read: 2 }, confusion: edits(1, 0, 0), staleEdits: [stale(null, false)] }),
			fix(1, 1, { arm: "extension", cost: 0.2 }),
			fix(1, 1, { model: "m2", cost: 0.4 }),
		];
		const summary = (results: RunResult[]) => formatSummary({ rows: summarizeRuns(results), results, meta: { models: ["m"], arms: ["stock", "extension"], repeat: 2, hostVersion: "1.11.0", spent: 1, maxCost: 2, skipped: 0, startedAt: "2026-12-27T12:00:00.000Z" } });
		const text = summary([run({}), ...fixes]);
		const table = text.slice(text.indexOf("## By place in the session"), text.indexOf("## Passes per task"));
		expect(table.split("\n").filter((row) => row.startsWith("|"))).toEqual([
			"| Model | Arm | Place | Pass | Cost | Prompt tokens | Read calls | Edit calls | Refused edits | Stale-view edits | Stale refused | Stale named |",
			"|---|---|---|---|---|---|---|---|---|---|---|---|",
			"| m | stock | all | 3/4 | $0.2500 Δ0.1000 | 5000 Δ1000 | 2.0 Δ0.0 | 1.5 Δ1.0 | 0.50 Δ1.00 | 0.75 Δ0.50 | 0.25 Δ0.50 | 0.25 Δ0.50 |",
			"| m | stock | 1 | 2/2 | $0.1000 Δ0.0000 | 2000 Δ0 | 3.0 Δ2.0 | 1.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 |",
			"| m | stock | 2 | 1/2 | $0.4000 Δ0.2000 | 8000 Δ2000 | 1.0 Δ2.0 | 2.0 Δ2.0 | 1.00 Δ2.00 | 1.50 Δ1.00 | 0.50 Δ1.00 | 0.50 Δ1.00 |",
			"| m | extension | all | 1/1 | $0.2000 | 500 | 2.0 | 1.0 | 0.00 | 0.00 | 0.00 | 0.00 |",
			"| m | extension | 1 | 1/1 | $0.2000 | 500 | 2.0 | 1.0 | 0.00 | 0.00 | 0.00 | 0.00 |",
			"| m2 | stock | all | 1/1 | $0.4000 | 500 | 2.0 | 1.0 | 0.00 | 0.00 | 0.00 | 0.00 |",
			"| m2 | stock | 1 | 1/1 | $0.4000 | 500 | 2.0 | 1.0 | 0.00 | 0.00 | 0.00 | 0.00 |",
		]);
		expect(summary([run({})])).not.toContain("By place");
	});

	it("dates the summary line with the run's start day in UTC", () => {
		// 02:12 UTC is the previous day in New York, so a local-date summary fails here on any machine.
		const zone = process.env.TZ;
		process.env.TZ = "America/New_York";
		try {
			const text = formatSummary({ rows: [], results: [], meta: { models: ["openai-codex/gpt-6-luna", "anthropic-cc/claude-sonnet-5-5"], arms: ["stock", "extension", "no-ls-find", "no-ls-find-grep"], repeat: 2, hostVersion: "1.5.0", spent: 3.4812406800000018, maxCost: 18, skipped: 0, startedAt: "2026-11-05T02:12:31.122Z" } });
			expect(text.split("\n")[2]).toBe("Pi 1.5.0 on 2026-11-05; arms stock, extension, no-ls-find, no-ls-find-grep; 2 repeat(s); spent $3.4812 of $18.");
		} finally {
			if (zone === undefined) delete process.env.TZ;
			else process.env.TZ = zone;
		}
	});
});

describe("locateTask", () => {
	const ansi = locateTask(TASKS.find((task) => task.id === "ansi-cursor-codes")!);
	let dir: string;

	beforeAll(() => {
		dir = mkdtempSync(join(tmpdir(), "tool-ab-"));
		ansi.prepare(dir);
	}, 60_000);

	afterAll(() => {
		if (dir) rmSync(dir, { recursive: true, force: true });
	});

	it("prepares the snapshot as a git repo with everything committed", () => {
		expect(execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" })).toBe("");
		expect(execFileSync("git", ["grep", "-l", "stripAnsi", "--", "src/ansi.ts"], { cwd: dir, encoding: "utf8" }).trim()).toBe("src/ansi.ts");
	});

	it("checks in a child process", async () => {
		expect(await ansi.verify(dir, 30_000)).toEqual([expect.stringMatching(/^cursor codes: got/)]);
	}, 30_000);

	it("fails a check that hangs once its timeout passes, though a process it left holds its output open", async () => {
		writeFileSync(join(dir, "src/ansi.ts"), 'import { spawn } from "node:child_process";\nspawn("sleep", ["20"], { detached: true, stdio: "inherit" });\nwhile (true) {}\nexport const stripAnsi = (s: string) => s;\n');
		const started = Date.now();
		expect(await ansi.verify(dir, 2000)).toEqual(["check timed out after 2s"]);
		expect(Date.now() - started).toBeLessThan(10_000);
	}, 30_000);

	it("leaves no git maintenance running in the background to write into the workspace", () => {
		// git commit starts `git maintenance run --auto`, which detaches and may repack the snapshot while the workspace is being removed.
		const scratch = mkdtempSync(join(tmpdir(), "tool-ab-trace-"));
		const trace = join(scratch, "trace2.jsonl");
		const saved = process.env.GIT_TRACE2_EVENT;
		process.env.GIT_TRACE2_EVENT = trace;
		try {
			ansi.prepare(join(scratch, "workspace"));
			const started: string[][] = readFileSync(trace, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line))
				.filter((event) => event.event === "start").map((event) => event.argv);
			expect(started.some((argv) => argv.includes("commit"))).toBe(true);
			expect(started.filter((argv) => argv.includes("maintenance"))).toEqual([]);
		} finally {
			if (saved === undefined) delete process.env.GIT_TRACE2_EVENT;
			else process.env.GIT_TRACE2_EVENT = saved;
			rmSync(scratch, { recursive: true, force: true });
		}
	}, 60_000);
});

describe("treeChanges", () => {
	it("hashes uncommitted changes to what an arm loads, and nothing else", () => {
		const repo = mkdtempSync(join(tmpdir(), "tool-ab-tree-"));
		try {
			const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd: repo, stdio: "ignore" });
			mkdirSync(join(repo, "src"));
			writeFileSync(join(repo, "index.ts"), "export {};\n");
			writeFileSync(join(repo, "src/a.ts"), "export const a = 1;\n");
			git("init", "--quiet");
			git("add", "-A");
			git("commit", "--quiet", "--no-verify", "-m", "init");
			expect(treeChanges(repo)).toBeNull();
			// an --out inside the repo, and a doc, are not the treatment
			mkdirSync(join(repo, "bench-results"));
			writeFileSync(join(repo, "bench-results/results.jsonl"), "{}\n");
			writeFileSync(join(repo, "NOTES.md"), "notes\n");
			expect(treeChanges(repo)).toBeNull();
			writeFileSync(join(repo, "src/a.ts"), "export const a = 2;\n");
			const edited = treeChanges(repo);
			expect(edited).toMatch(/^[0-9a-f]{16}$/);
			writeFileSync(join(repo, "src/b.ts"), "export const b = 1;\n");
			const added = treeChanges(repo);
			expect(added).not.toBe(edited);
			writeFileSync(join(repo, "src/b.ts"), "export const b = 2;\n");
			expect(treeChanges(repo)).not.toBe(added);
			// git status names a new folder, not the files in it
			mkdirSync(join(repo, "src/plugins"));
			writeFileSync(join(repo, "src/plugins/on.ts"), "export {};\n");
			const plugged = treeChanges(repo);
			renameSync(join(repo, "src/plugins/on.ts"), join(repo, "src/plugins/off.ts"));
			expect(treeChanges(repo)).not.toBe(plugged);
		} finally {
			rmSync(repo, { recursive: true, force: true });
		}
	});
});

const gitRepo = (files: Record<string, string>) => {
	const repo = mkdtempSync(join(tmpdir(), "tool-ab-checkout-"));
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(repo, path)), { recursive: true });
		writeFileSync(join(repo, path), text);
	}
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd: repo, stdio: "ignore" });
	git("init", "--quiet");
	git("add", "-A");
	git("commit", "--quiet", "--no-verify", "-m", "init");
	return repo;
};

describe("benchHost", () => {
	const stubHost = (dir: string, version: string) => {
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "package.json"), JSON.stringify({ version, bin: { pi: "dist/cli.js" } }));
	};
	let scratch: string;
	let repo: string;
	let inside: string;

	beforeAll(() => {
		scratch = mkdtempSync(join(tmpdir(), "tool-ab-host-"));
		repo = join(scratch, "repo");
		inside = join(repo, "node_modules/@earendil-works/pi-coding-agent");
		stubHost(inside, "1.2.3");
	});

	afterAll(() => {
		if (scratch) rmSync(scratch, { recursive: true, force: true });
	});

	it("runs a host outside the checkout as it is", () => {
		const outside = join(scratch, "override");
		stubHost(outside, "9.9.9");
		const install = () => { throw new Error("installed"); };
		expect(benchHost({ host: outside, version: "9.9.9" }, repo, { cacheDir: join(scratch, "cache"), install })).toEqual({ host: outside, version: "9.9.9", cli: join(outside, "dist/cli.js") });
	});

	it("installs the version of a host inside the checkout outside it, once", () => {
		const cacheDir = join(scratch, "cache");
		const installs: string[] = [];
		const install = (version: string, prefix: string) => {
			installs.push(version);
			stubHost(join(prefix, "node_modules/@earendil-works/pi-coding-agent"), version);
		};
		const host = join(cacheDir, "1.2.3/node_modules/@earendil-works/pi-coding-agent");
		const expected = { host, version: "1.2.3", cli: join(host, "dist/cli.js") };
		expect(benchHost({ host: inside, version: "1.2.3" }, repo, { cacheDir, install })).toEqual(expected);
		expect(benchHost({ host: inside, version: "1.2.3" }, repo, { cacheDir, install })).toEqual(expected);
		expect(installs).toEqual(["1.2.3"]);
	});

	it("refuses an installed host that resolves into the checkout", () => {
		const cacheDir = join(scratch, "linked-cache");
		mkdirSync(cacheDir);
		symlinkSync(repo, join(cacheDir, "1.2.3"));
		const install = () => { throw new Error("installed"); };
		expect(() => benchHost({ host: inside, version: "1.2.3" }, repo, { cacheDir, install })).toThrow(/inside the checkout/);
	});

	it("leaves nothing behind from an install that fails", () => {
		const cacheDir = join(scratch, "failing-cache");
		const install = () => { throw new Error("registry down"); };
		expect(() => benchHost({ host: inside, version: "1.2.3" }, repo, { cacheDir, install })).toThrow("registry down");
		expect(readdirSync(cacheDir)).toEqual([]);
	});

	it("refuses a host inside the checkout when its install would be inside too", () => {
		const install = () => { throw new Error("installed"); };
		expect(() => benchHost({ host: inside, version: "1.2.3" }, repo, { cacheDir: join(repo, "tmp/hosts"), install })).toThrow(/inside the checkout/);
	});
});

describe("checkoutTree", () => {
	it("changes with any file git tracks or would add, and with nothing ignored or excluded", () => {
		const repo = gitRepo({ "src/a.ts": "a\n", ".gitignore": "tmp/\n" });
		try {
			// an --out outside what git ignores, and one inside it, as the default tmp/bench-results is
			mkdirSync(join(repo, "out"));
			mkdirSync(join(repo, "tmp/bench-results"), { recursive: true });
			const tree = () => checkoutTree(repo, [join(repo, "out"), join(repo, "tmp/bench-results")]);
			const clean = tree();
			expect(clean).toBe(execFileSync("git", ["rev-parse", "HEAD^{tree}"], { cwd: repo, encoding: "utf8" }).trim());
			writeFileSync(join(repo, "tmp/scratch.txt"), "ignored\n");
			writeFileSync(join(repo, "tmp/bench-results/results.jsonl"), "{}\n");
			writeFileSync(join(repo, "out/results.jsonl"), "{}\n");
			expect(tree()).toBe(clean);
			writeFileSync(join(repo, "notes.md"), "one\n");
			const untracked = tree();
			expect(untracked).not.toBe(clean);
			writeFileSync(join(repo, "notes.md"), "two\n");
			expect(tree()).not.toBe(untracked);
			expect(execFileSync("git", ["status", "--porcelain"], { cwd: repo, encoding: "utf8" })).toBe("?? notes.md\n?? out/\n");
		} finally {
			rmSync(repo, { recursive: true, force: true });
		}
	});
});

describe("guardedWorker", () => {
	it("fails a run after which the checkout changed, records it, and launches nothing more", async () => {
		const repo = gitRepo({ "src/a.ts": "a\n" });
		try {
			const launched: number[] = [];
			const recorded: Array<{ job: number; pass: boolean; failure: string | null }> = [];
			const run = async (job: number) => {
				launched.push(job);
				if (job === 1) writeFileSync(join(repo, "src/a.ts"), "escaped\n");
				return [{ job, cost: 0.01, pass: true, failure: null }];
			};
			const worker = guardedWorker(run, (result) => recorded.push(result), { repo, exclude: [] });
			await expect(runJobs([0, 1, 2, 3], { concurrency: 1, maxCost: 1, spent: 0, maxRunCost: null }, worker)).rejects.toThrow(/checkout .* changed/);
			expect(launched).toEqual([0, 1]);
			expect(recorded).toEqual([
				{ job: 0, cost: 0.01, pass: true, failure: null },
				{ job: 1, cost: 0.01, pass: false, failure: "checkout-changed" },
			]);
		} finally {
			rmSync(repo, { recursive: true, force: true });
		}
	});

	it("returns the cost of all a job's results, and fails each when the checkout changed", async () => {
		const repo = gitRepo({ "src/a.ts": "a\n" });
		try {
			const recorded: Array<{ pass: boolean; failure: string | null }> = [];
			const worker = guardedWorker(async (escape: boolean) => {
				if (escape) writeFileSync(join(repo, "src/a.ts"), "escaped\n");
				return [{ cost: 1, pass: true, failure: null }, { cost: 2, pass: false, failure: "check" }];
			}, (result) => recorded.push(result), { repo, exclude: [] });
			expect(await worker(false)).toEqual({ cost: 3 });
			await expect(worker(true)).rejects.toThrow(/checkout .* changed/);
			expect(recorded.map(({ pass, failure }) => [pass, failure])).toEqual([[true, null], [false, "check"], [false, "checkout-changed"], [false, "checkout-changed"]]);
		} finally {
			rmSync(repo, { recursive: true, force: true });
		}
	});

	it("records a run that reached the answer as that, though it also changed the checkout, and still stops", async () => {
		const repo = gitRepo({ "src/a.ts": "a\n" });
		try {
			const recorded: Array<{ pass: boolean; failure: string | null }> = [];
			const worker = guardedWorker(async (_job: number) => {
				writeFileSync(join(repo, "src/a.ts"), "escaped\n");
				return [{ cost: 0.01, pass: false, failure: "answer-reached" }];
			}, (result) => recorded.push(result), { repo, exclude: [] });
			await expect(worker(0)).rejects.toThrow(/checkout .* changed/);
			expect(recorded).toEqual([{ cost: 0.01, pass: false, failure: "answer-reached" }]);
		} finally {
			rmSync(repo, { recursive: true, force: true });
		}
	});
});
describe("tool-ab.mjs through a stub host", () => {
	const checkout = resolve(dirname(fileURLToPath(import.meta.url)), "..");
	// The harness guards the checkout it runs from: run it from a scratch clone, so another test writing into this one fails no run.
	let repo: string;
	let script: string;
	let scratch: string;
	let host: string;
	let out: string;
	let provider: string;
	const run = (args: string[], env: Record<string, string>) => spawnSync(
		process.execPath,
		[script, "--max-cost", "1", "--tasks", "ansi-cursor-codes", "--repeat", "1", ...args],
		// A PI_HASHLINE_BUILTIN set where the harness runs must reach no arm that doesn't name its own.
		{ env: { ...process.env, PI_HASHLINE_BUILTIN: "read", ...env }, encoding: "utf8" },
	);
	const runCli = (...extra: string[]) => run(["--models", "p/m", "--out", out, "--provider-extension", provider, ...extra], { PI_COMPAT_HOST: host });
	const readRun = (dir: string) => JSON.parse(readFileSync(join(dir, "run.json"), "utf8"));

	beforeAll(() => {
		scratch = realpathSync(mkdtempSync(join(tmpdir(), "tool-ab-cli-")));
		repo = join(scratch, "repo");
		host = join(scratch, "host");
		out = join(scratch, "out");
		// Shared objects keep the locate snapshot reachable; the scripts are copied from the working tree, so uncommitted edits run.
		execFileSync("git", ["clone", "--quiet", "--shared", "--no-checkout", checkout, repo]);
		cpSync(join(checkout, "scripts"), join(repo, "scripts"), { recursive: true });
		for (const path of ["node_modules", "src", "prompts", "index.ts", "package.json"]) symlinkSync(join(checkout, path), join(repo, path));
		// Committed alone, so the scratch checkout is clean, as the harness's own would be.
		const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "-c", "maintenance.auto=false", ...args], { cwd: repo, stdio: "ignore" });
		git("add", "-A");
		git("commit", "--quiet", "--no-verify", "-m", "scripts");
		script = join(repo, "scripts/bench/tool-ab.mjs");
		provider = join(gitRepo({ "src/index.ts": "export default () => {};\n", "notes.md": "a\n" }), "src/index.ts");
		mkdirSync(host);
		// A host whose Pi CLI records the arguments, the PI_HASHLINE_BUILTIN and the TMPDIR it was launched with.
		writeFileSync(join(host, "package.json"), JSON.stringify({ version: "0.0.0-stub", bin: { pi: "cli.mjs" } }));
		writeFileSync(join(host, "cli.mjs"), "import { mkdirSync, readdirSync, writeFileSync } from \"node:fs\";\nconst { PI_HASHLINE_BUILTIN: builtin = null, TMPDIR: temp } = process.env;\nconsole.log(JSON.stringify({ type: \"stub\", argv: process.argv.slice(2), builtin, temp, tempFiles: readdirSync(temp) }));\nwriteFileSync(temp + \"/pi-bash-1.log\", temp, { mode: process.env.STUB_LOCKED ? 0 : 0o600 });\nmkdirSync(temp + \"/suite\");\n");
	});

	afterAll(() => {
		if (scratch) rmSync(scratch, { recursive: true, force: true });
		if (provider) rmSync(resolve(provider, "../.."), { recursive: true, force: true });
	});

	it("launches each arm through the selected host's CLI, with its extension, exclusions, added tools and built-ins", () => {
		const first = runCli();
		expect(first.status, first.stderr).toBe(0);
		const launch = (arm: string) => {
			const trace = readFileSync(join(out, "traces/p_m", arm, "ansi-cursor-codes#1.jsonl"), "utf8");
			const { argv, builtin }: { argv: string[]; builtin: string | null } = JSON.parse(trace.split("\n")[0]);
			const after = (flag: string) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : null);
			return { extensions: argv.filter((_arg, i) => argv[i - 1] === "-e"), exclude: after("--exclude-tools"), tools: after("--tools"), builtin };
		};
		const index = join(repo, "index.ts");
		const pi = (exclude: string | null, tools: string | null = null, extensions: string[] = []) => ({ extensions: [provider, ...extensions], exclude, tools, builtin: "" });
		const hashline = (exclude: string | null, builtin = "", tools: string | null = null) => ({ ...pi(exclude, tools, [index]), builtin });
		expect(Object.fromEntries(ARMS.map((arm) => [arm.name, launch(arm.name)]))).toEqual({
			stock: pi(null),
			extension: hashline(null, "", "+ls,+find"),
			"no-ls-find": hashline("ls,find"),
			"no-ls-find-grep": hashline("ls,find,grep"),
			"pi-edit": hashline("ls,find", "edit,write"),
			"pi-read": hashline("ls,find", "read"),
			"pi-read-edit": hashline("ls,find", "read,edit,write"),
			"bash-read-edit": hashline("ls,find,read,edit,write"),
			"bash-only": pi("read,edit,write"),
			scripting: pi("read,edit,write", "+codemode", ["builtin:codemode"]),
			"pi-codemode": pi(null, "+codemode", ["builtin:codemode"]),
			"hashline-codemode": pi(null, "+codemode", ["builtin:codemode", index]),
		});
		expect(readRun(out)).toMatchObject({ host: { version: "0.0.0-stub", cli: join(host, "cli.mjs") }, spent: 0, skipped: 0 });
	}, 120_000);

	it("gives each run an empty TMPDIR of its own, and keeps the files left in it beside the trace", () => {
		const own = join(scratch, "temp-out");
		const proc = run(["--models", "p/m", "--arms", "stock,bash-only", "--out", own, "--provider-extension", provider], { PI_COMPAT_HOST: host });
		expect(proc.status, proc.stderr).toBe(0);
		const arms = ["stock", "bash-only"];
		const runs: Array<{ argv: string[]; temp: string; tempFiles: string[] }> = arms.map((arm) => JSON.parse(readFileSync(join(own, "traces/p_m", arm, "ansi-cursor-codes#1.jsonl"), "utf8").split("\n")[0]));
		expect(new Set([tmpdir(), ...runs.map(({ temp }) => temp)]).size).toBe(3);
		for (const { argv, temp, tempFiles } of runs) {
			expect(tempFiles).toEqual([]);
			expect(existsSync(temp)).toBe(false);
			const prompt = argv.at(-1)!;
			const task = TASKS.find(({ id }) => id === "ansi-cursor-codes")!.prompt;
			expect(prompt.startsWith(task)).toBe(true);
			expect(prompt.slice(task.length)).toMatch(/\$TMPDIR.*\/tmp/);
		}
		// Pi saves an output it cuts there, and the trace names it.
		for (const [i, arm] of arms.entries()) {
			const kept = join(own, "traces/p_m", arm, "ansi-cursor-codes#1.files");
			expect(readdirSync(kept)).toEqual(["pi-bash-1.log"]);
			expect(readFileSync(join(kept, "pi-bash-1.log"), "utf8")).toBe(runs[i].temp);
		}
	}, 60_000);

	it("records a run whose left files can't be kept, and leaves its TMPDIR in place", () => {
		const locked = join(scratch, "locked-out");
		const proc = run(["--models", "p/m", "--arms", "stock", "--out", locked, "--provider-extension", provider], { PI_COMPAT_HOST: host, STUB_LOCKED: "1" });
		expect(proc.status, proc.stderr).toBe(0);
		expect(readFileSync(join(locked, "results.jsonl"), "utf8").trim().split("\n")).toHaveLength(1);
		const { temp }: { temp: string } = JSON.parse(readFileSync(join(locked, "traces/p_m/stock/ansi-cursor-codes#1.jsonl"), "utf8").split("\n")[0]);
		try {
			expect(proc.stderr).toContain(temp);
			expect(readdirSync(temp)).toContain("pi-bash-1.log");
		} finally {
			rmSync(temp, { recursive: true, force: true });
		}
	}, 60_000);

	it("names the commit of each provider extension in run.json, and none for one git doesn't track", () => {
		const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dirname(provider), encoding: "utf8" }).trim();
		const untracked = join(scratch, "untracked.ts");
		writeFileSync(untracked, "export default () => {};\n");
		const other = join(scratch, "untracked-out");
		const start = (...extra: string[]) => run(["--models", "p/m", "--arms", "stock", "--out", other, "--provider-extension", provider, "--provider-extension", untracked, ...extra], { PI_COMPAT_HOST: host });
		const proc = start();
		expect(proc.status, proc.stderr).toBe(0);
		expect(readRun(other).providerExtensions).toEqual([{ path: provider, commit, changes: null }, { path: untracked, commit: null, changes: expect.stringMatching(/^[0-9a-f]{16}$/) }]);
		expect(start("--resume").status).toBe(0);
		writeFileSync(untracked, "export default () => { /* changed */ };\n");
		const changed = start("--resume");
		expect(changed.status).not.toBe(0);
		expect(changed.stderr).toContain("--resume: providerExtensions changed");
	}, 60_000);

	it("runs an untracked provider given as a folder, and sees its files change, its node_modules aside", () => {
		const folder = join(scratch, "provider-folder");
		mkdirSync(join(folder, "node_modules"), { recursive: true });
		writeFileSync(join(folder, "index.ts"), "export default () => {};\n");
		const start = (...extra: string[]) => run(["--models", "p/m", "--arms", "stock", "--out", join(scratch, "folder-out"), "--provider-extension", folder, ...extra], { PI_COMPAT_HOST: host });
		const first = start();
		expect(first.status, first.stderr).toBe(0);
		writeFileSync(join(folder, "node_modules/cache.js"), "1\n");
		expect(start("--resume").status).toBe(0);
		writeFileSync(join(folder, "index.ts"), "export default () => { /* changed */ };\n");
		expect(start("--resume").stderr).toContain("--resume: providerExtensions changed");
	}, 60_000);

	it("runs a past fix, scored by the fix's own tests, which an unchanged workspace fails", () => {
		const fixes = join(scratch, "fixes");
		const proc = run(["--models", "p/m", "--arms", "stock", "--out", fixes, "--provider-extension", provider, "--tasks", "markdown-sections"], { PI_COMPAT_HOST: host });
		expect(proc.status, proc.stderr).toBe(0);
		const { set, task, pass, failure, diffs }: RunResult = JSON.parse(readFileSync(join(fixes, "results.jsonl"), "utf8"));
		expect({ set, task, pass, failure }).toEqual({ set: "real-fix", task: "markdown-sections", pass: false, failure: "check" });
		expect(diffs).toContainEqual(expect.stringContaining("runs a section through its subsections"));
	}, 120_000);

	it("records a run whose check throws as failed, and goes on", () => {
		const broken = join(scratch, "broken");
		const agentDir = join(scratch, "broken-agent");
		mkdirSync(agentDir);
		const proc = run(
			["--models", "stand-in/m", "--arms", "bash-only", "--repeat", "2", "--out", broken, "--provider-extension", join(checkout, "tests/fixtures/bench/stand-in-provider.ts"), "--tasks", "markdown-sections"],
			{
				PI_COMPAT_HOST: join(checkout, "node_modules/@earendil-works/pi-coding-agent"),
				PI_CODING_AGENT_DIR: agentDir,
				// The fix's own config can't be written over a folder that holds one.
				STAND_IN_CALLS: JSON.stringify([["bash", { command: "rm vitest.config.ts && mkdir -p vitest.config.ts/full" }]]),
			},
		);
		expect(proc.status, proc.stderr).toBe(0);
		const results: RunResult[] = readFileSync(join(broken, "results.jsonl"), "utf8").split("\n").filter(Boolean).map((text) => JSON.parse(text));
		expect(results.map(({ pass, failure, diffs }) => ({ pass, failure, diffs }))).toEqual(
			Array(2).fill({ pass: false, failure: "check", diffs: [expect.stringMatching(/^check threw: .*tar/)] }),
		);
	}, 120_000);

	it("refuses a directory that holds results without --resume", () => {
		const again = runCli();
		expect(again.status).not.toBe(0);
		expect(again.stderr).toContain("pass --resume");
	});

	it("resumes only the same treatment", () => {
		const resumed = runCli("--resume");
		expect(resumed.status, resumed.stderr).toBe(0);
		expect(resumed.stderr).toContain("0 runs");
		// a file beside the provider's folder is not the treatment; its own code is
		writeFileSync(resolve(provider, "../../notes.md"), "b\n");
		expect(runCli("--resume").status).toBe(0);
		writeFileSync(provider, "export default () => { /* changed */ };\n");
		const provided = runCli("--resume");
		expect(provided.status).not.toBe(0);
		expect(provided.stderr).toContain("--resume: providerExtensions changed");
		execFileSync("git", ["checkout", "--quiet", "--", "."], { cwd: resolve(provider, "../..") });
		const before = readRun(out);
		writeFileSync(join(out, "run.json"), JSON.stringify({ ...before, extension: { ...before.extension, commit: "0".repeat(40) } }));
		const changed = runCli("--resume");
		expect(changed.status).not.toBe(0);
		expect(changed.stderr).toContain("--resume: extension changed");
	}, 60_000);

	it("declares each setup's tools on the locked Pi, and fails a run that opens the checkout as answer-reached", () => {
		const setups = join(scratch, "setups");
		const agentDir = join(scratch, "agent");
		mkdirSync(agentDir);
		const proc = run(
			["--models", "stand-in/m", "--arms", "bash-only,scripting,pi-codemode,hashline-codemode", "--out", setups, "--provider-extension", join(checkout, "tests/fixtures/bench/stand-in-provider.ts")],
			{
				PI_COMPAT_HOST: join(checkout, "node_modules/@earendil-works/pi-coding-agent"),
				PI_CODING_AGENT_DIR: agentDir,
				STAND_IN_CALLS: JSON.stringify([["bash", { command: `ls ${repo}` }]]),
			},
		);
		expect(proc.status, proc.stderr).toBe(0);
		const declared = (arm: string) => readFileSync(join(setups, "traces/stand-in_m", arm, "ansi-cursor-codes#1.jsonl"), "utf8").split("\n").filter(Boolean)
			.map((text) => JSON.parse(text)).filter((event) => event.type === "message_end" && event.message.role === "system")
			.flatMap((event) => event.message.toolsAdded.map((tool: { name: string }) => tool.name)).sort();
		expect(declared("bash-only")).toEqual(["bash"]);
		expect(declared("scripting")).toEqual(["bash", "codemode"]);
		expect(declared("pi-codemode")).toEqual(["bash", "codemode", "edit", "read", "write"]);
		expect(declared("hashline-codemode")).toEqual(["ast_search", "bash", "codemode", "edit", "grep", "nu", "read", "write"]);
		const results: RunResult[] = readFileSync(join(setups, "results.jsonl"), "utf8").split("\n").filter(Boolean).map((text) => JSON.parse(text));
		// Results come in the order the runs finish, two at a time.
		expect(Object.fromEntries(results.map((result) => [result.arm, [result.pass, result.failure, result.diffs]]))).toEqual(
			Object.fromEntries(["bash-only", "scripting", "pi-codemode", "hashline-codemode"].map((arm) => [arm, [false, "answer-reached", [JSON.stringify({ command: `ls ${repo}` })]]])),
		);
		expect(results).toHaveLength(4);
	}, 120_000);
});

describe("tool-ab.mjs task names", () => {
	const bench = resolve(dirname(fileURLToPath(import.meta.url)), "../scripts/bench");
	const ids = ["unique-10-plain", "unique-100-unicode", "unique-1000-plain", "multi-file-1-unicode", "multi-file-2-plain", "replace-block-10-unicode"];
	let checkout: string;

	beforeAll(() => {
		checkout = gitRepo({
			"src/suites/explicit-edit/fixtures.ts": `export const explicitEditTasks = () => ${JSON.stringify(ids)}.map((id) => ({ id, prompt: id, input: {}, expected: {} }));\n`,
		});
	});

	afterAll(() => {
		if (checkout) rmSync(checkout, { recursive: true, force: true });
	});

	it("selects every locate task, then the Explicit Edit sample of one per family that explicit-edit.mjs picks", () => {
		const list = (script: string, ...args: string[]) => {
			const proc = spawnSync(process.execPath, [join(bench, script), "--list", "--bench-dir", checkout, ...args], { encoding: "utf8" });
			expect(proc.status, proc.stderr).toBe(0);
			return proc.stdout.trim().split("\n");
		};
		const sample = list("explicit-edit.mjs", "--sample", "1");
		expect(sample).toHaveLength(3);
		expect(new Set(sample.map((id) => id.replace(/-\d.*$/, "")))).toEqual(new Set(["unique", "multi-file", "replace-block"]));
		expect(TASKS).toHaveLength(10);
		expect(list("tool-ab.mjs", "--tasks", "locate,edit-sample")).toEqual([...TASKS.map((task) => `locate\t${task.id}`), ...sample.map((id) => `edit\t${id}`)]);
	}, 60_000);

	it.each([
		["locate", TASKS],
		["real-fix", REAL_FIX_TASKS],
		["changing-file", CHANGING_FILE_TASKS],
	])("needs no Explicit Edit checkout for the %s tasks alone", (set, tasks) => {
		const absent = join(checkout, "absent/bench");
		const proc = spawnSync(process.execPath, [join(bench, "tool-ab.mjs"), "--list", "--bench-dir", absent, "--tasks", set], { encoding: "utf8" });
		expect(proc.status, proc.stderr).toBe(0);
		expect(proc.stdout.trim().split("\n")).toEqual(tasks.map((task) => `${set}\t${task.id}`));
		expect(existsSync(join(checkout, "absent"))).toBe(false);
	}, 60_000);
});
