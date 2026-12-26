// The hashline-worth run's analysis record (unmaintained, not tested): what the summary doesn't show, per set, model and
// arm. Turns; the tokens of a run's first prompt, tool declarations included; the share of wall time spent waiting on
// tools, from each reply's end to its last tool result; and the runs that made a change with `edit` or `write`, or called
// `codemode`, calls inside a script among them.
// Usage: node traces.mjs <out dir>, with its traces/
import { readFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2];
const runs = readFileSync(join(out, "results.jsonl"), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
const order = (run) => [["real-fix", "changing-file"].indexOf(run.set), ["opus", "sonnet", "haiku"].findIndex((name) => run.model.includes(name)), ["bash-only", "scripting", "pi-codemode", "hashline-codemode"].indexOf(run.arm)].join("");
const rows = Map.groupBy(runs.toSorted((a, b) => order(a).localeCompare(order(b))), (run) => [run.set, run.model.split("/")[1], run.arm].join(" | "));
const sum = (values) => values.reduce((total, value) => total + value, 0);
const setShare = {};

console.log("| set | model | arm | runs | turns | first prompt, tokens | wall time in tools | runs with `edit` or `write` | runs with `codemode` |\n|---|---|---|---:|---:|---:|---:|---:|---:|");
for (const [row, inRow] of rows) {
	const seen = inRow.map((run) => {
		const path = join(out, "traces", run.model.replace(/[^\w.-]+/g, "_"), run.arm, `${run.task}#${run.attempt}.jsonl`);
		const events = readFileSync(path, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
		const messages = events.filter((event) => event.type === "message_end").map((event) => event.message);
		const replies = messages.flatMap((message, index) => (message.role === "assistant" ? [{ message, index }] : []));
		const { usage } = replies[0].message;
		const inTools = sum(replies.map(({ message, index }) => {
			let end = 0;
			for (let i = index + 1; messages[i]?.role === "toolResult"; i++) end = Math.max(end, messages[i].timestamp);
			return end ? Math.max(0, end - message.timestamp - message.durationMs) : 0;
		}));
		const called = new Set(events.filter((event) => event.type === "tool_execution_start").map((event) => event.toolName));
		return { inTools, first: usage.input + usage.cacheRead + usage.cacheWrite, changed: run.confusion.edits > 0 || called.has("edit") || called.has("write"), scripted: called.has("codemode") };
	});
	const share = (setShare[inRow[0].set] ??= { tools: 0, wall: 0 });
	const [tools, wall] = [sum(seen.map((run) => run.inTools)), sum(inRow.map((run) => run.durationMs))];
	share.tools += tools;
	share.wall += wall;
	const count = (flag) => seen.filter((run) => run[flag]).length;
	console.log(`| ${row} | ${inRow.length} | ${(sum(inRow.map((run) => run.turns)) / inRow.length).toFixed(1)} | ${Math.round(sum(seen.map((run) => run.first)) / inRow.length)} | ${((100 * tools) / wall).toFixed(0)}% | ${count("changed")} | ${count("scripted")} |`);
}
console.log(`\nWall time in tools, every run of a set: ${Object.entries(setShare).map(([set, { tools, wall }]) => `${set} ${((100 * tools) / wall).toFixed(0)}%`).join(", ")}.`);
