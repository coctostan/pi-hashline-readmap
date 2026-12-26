// The hashline-worth run's analysis record (unmaintained, not tested): how far apart each two arms are, and how far the
// tasks alone could put them. Per set and model, a task's value in an arm is the mean of its repeats, since repeats of
// one task aren't independent; the interval is a 95% paired t over the tasks. Passes as a difference in points, the rest
// as a ratio, from the mean of the tasks' log ratios, so a cheap task weighs as much as a dear one.
// Usage: node gaps.mjs <out dir> [<task>,<task>…], the tasks to leave out
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ARMS = ["bash-only", "scripting", "pi-codemode", "hashline-codemode"];
/** The 97.5% point of Student's t, by degrees of freedom: 16 tasks, 14 or 4. */
const T = { 15: 2.1314, 13: 2.1604, 3: 3.1824 };
const RATIOS = {
	cost: (run) => run.cost,
	"input tokens": (run) => run.inputTokens,
	"output tokens": (run) => run.tokens - run.inputTokens,
	"wall time": (run) => run.durationMs,
};

const [out, leftOut = ""] = process.argv.slice(2);
const excluded = leftOut.split(",");
const runs = readFileSync(join(out, "results.jsonl"), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)).filter((run) => !excluded.includes(run.task));
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const signed = (value) => `${value > 0 ? "+" : ""}${value.toFixed(1).replace(/^-0\.0$/, "0.0")}`;

/** The mean of the tasks' gaps and half its interval's width. */
function interval(gaps) {
	const middle = mean(gaps);
	const deviation = Math.sqrt(gaps.reduce((sum, gap) => sum + (gap - middle) ** 2, 0) / (gaps.length - 1));
	return { middle, half: (T[gaps.length - 1] * deviation) / Math.sqrt(gaps.length) };
}

console.log(`| set | model | arm | against | passes, points | ${Object.keys(RATIOS).join(" | ")} |\n|---|---|---|---|---:|${Object.keys(RATIOS).map(() => "---:|").join("")}`);
for (const set of ["real-fix", "changing-file"]) for (const model of [...new Set(runs.map((run) => run.model))]) {
	const cell = runs.filter((run) => run.set === set && run.model === model);
	const tasks = [...new Set(cell.map((run) => run.task))];
	const value = (task, arm, of) => mean(cell.filter((run) => run.task === task && run.arm === arm).map(of));
	for (let b = 0; b < ARMS.length; b++) for (let a = b + 1; a < ARMS.length; a++) {
		const pass = interval(tasks.map((task) => 100 * (value(task, ARMS[a], (run) => Number(run.pass)) - value(task, ARMS[b], (run) => Number(run.pass)))));
		const cells = Object.values(RATIOS).map((of) => {
			const { middle, half } = interval(tasks.map((task) => Math.log(value(task, ARMS[a], of) / value(task, ARMS[b], of))));
			const clear = Math.abs(middle) > half ? "**" : "";
			return `${clear}${Math.exp(middle).toFixed(2)}${clear} (${Math.exp(middle - half).toFixed(2)} to ${Math.exp(middle + half).toFixed(2)})`;
		});
		const clear = Math.abs(pass.middle) > pass.half ? "**" : "";
		const passes = pass.half === 0 && pass.middle === 0 ? "0, no task differs" : `${clear}${signed(pass.middle)}${clear} (${signed(pass.middle - pass.half)} to ${signed(pass.middle + pass.half)})`;
		console.log(`| ${set} | ${model.split("/")[1]} | ${ARMS[a]} | ${ARMS[b]} | ${passes} | ${cells.join(" | ")} |`);
	}
}
