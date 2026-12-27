import { execFile, execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LONG_SESSIONS, REAL_FIX_TASKS } from "../scripts/bench/real-fix-tasks/tasks.mjs";
import { longSessionTask, type RunResult } from "../scripts/bench/tool-ab.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const git = (dir: string, ...args: string[]) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

let scratch: string;

beforeAll(() => {
	scratch = realpathSync(mkdtempSync(join(tmpdir(), "long-session-tasks-")));
});

afterAll(() => {
	if (scratch) rmSync(scratch, { recursive: true, force: true });
});

describe("long-session tasks", () => {
	it("are the 16 past fixes in commit order, 8 a session", () => {
		const commits = LONG_SESSIONS.map(({ fixes }) => fixes.map(({ commit }) => commit));
		expect(commits.map((session) => session.length)).toEqual([8, 8]);
		expect(new Set(commits.flat())).toEqual(new Set(REAL_FIX_TASKS.map(({ commit }) => commit)));
		const history = git(REPO, "rev-list", "--reverse", "--topo-order", commits.flat().at(-1)!).trim().split("\n");
		expect(commits.flat()).toEqual(history.filter((commit) => commits.flat().includes(commit)));
	});

	it("are selected by the name long-session, and need no Explicit Edit checkout", () => {
		const proc = spawnSync(process.execPath, [join(REPO, "scripts/bench/tool-ab.mjs"), "--list", "--bench-dir", join(scratch, "absent"), "--tasks", "long-session"], { encoding: "utf8" });
		expect(proc.status, proc.stderr).toBe(0);
		expect(proc.stdout.trim().split("\n")).toEqual(LONG_SESSIONS.map(({ id }) => `long-session\t${id}`));
	});

	it("ask for each fix in its own words, and say from the second on that the last change was merged with other work", () => {
		for (const session of LONG_SESSIONS) {
			const prompts = longSessionTask(session).fixes.map(({ prompt }) => prompt);
			expect(prompts[0]).toBe(session.fixes[0].prompt);
			for (const [i, prompt] of prompts.entries()) if (i > 0) {
				expect(prompt).toMatch(/^Your last change .*merged with other work/);
				expect(prompt.endsWith(`\n\n${session.fixes[i].prompt}`)).toBe(true);
			}
		}
	});

	it("moves the workspace to the next fix's starting tree, less space/, whatever the model left there, and keeps its history", async () => {
		const modules = join(scratch, "node_modules");
		mkdirSync(join(modules, "pkg"), { recursive: true });
		writeFileSync(join(modules, "pkg/index.js"), "");
		const [first, second] = longSessionTask({ id: "two", fixes: LONG_SESSIONS[0].fixes.slice(0, 2) }, modules).fixes;
		const dir = mkdtempSync(join(scratch, "move-"));
		const starting = (commit: string) => git(REPO, "ls-tree", "-r", `${commit}^`).split("\n").filter((row) => !row.includes("\tspace/"));
		await first.prepare(dir);
		expect(git(dir, "ls-tree", "-r", "HEAD").split("\n")).toEqual(starting(LONG_SESSIONS[0].fixes[0].commit));
		// An edit, a new file, an ignored one, a staged one, a deleted folder and a package of the model's.
		writeFileSync(join(dir, "src/edit.ts"), "mine\n");
		writeFileSync(join(dir, "mine.ts"), "");
		mkdirSync(join(dir, "tmp"));
		writeFileSync(join(dir, "tmp/ignored"), "");
		writeFileSync(join(dir, "staged.ts"), "");
		git(dir, "add", "staged.ts");
		rmSync(join(dir, "prompts"), { recursive: true });
		writeFileSync(join(dir, "node_modules/pkg/index.js"), "mine");
		await second.prepare(dir);
		expect(git(dir, "ls-tree", "-r", "HEAD").split("\n")).toEqual(starting(LONG_SESSIONS[0].fixes[1].commit));
		expect(git(dir, "status", "--porcelain", "--ignored").trim()).toBe("!! node_modules/");
		expect(readFileSync(join(dir, "node_modules/pkg/index.js"), "utf8")).toBe("");
		expect(git(dir, "rev-list", "--count", "HEAD").trim()).toBe("2");
	}, 60_000);
});

describe("a long session through a stub host", () => {
	const [session] = LONG_SESSIONS;
	let repo: string;
	let host: string;
	const results = (out: string): RunResult[] => readFileSync(join(out, "results.jsonl"), "utf8").trim().split("\n").map((text) => JSON.parse(text));
	const start = (out: string, env: Record<string, string>, ...extra: string[]) => new Promise<string | null>((done) => execFile(
		process.execPath,
		[join(repo, "scripts/bench/tool-ab.mjs"), "--models", "p/m", "--arms", "stock", "--tasks", session.id, "--repeat", "1", "--max-cost", "10", "--out", out, ...extra],
		{ env: { ...process.env, PI_COMPAT_HOST: host, ...env } },
		(error) => done(error && error.message),
	));

	beforeAll(() => {
		// The harness guards the checkout it runs from: run it from a scratch clone, so another test writing into this one fails no run.
		repo = join(scratch, "repo");
		execFileSync("git", ["clone", "--quiet", "--shared", "--no-checkout", REPO, repo]);
		cpSync(join(REPO, "scripts"), join(repo, "scripts"), { recursive: true });
		for (const path of ["src", "index.ts", "package.json"]) symlinkSync(join(REPO, path), join(repo, path));
		// Its packages linked one by one, since each move copies them: a copy of all of them takes seconds.
		mkdirSync(join(repo, "node_modules"));
		for (const name of readdirSync(join(REPO, "node_modules"))) if (name !== ".cache") symlinkSync(join(REPO, "node_modules", name), join(repo, "node_modules", name));
		const commit = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "-c", "maintenance.auto=false", ...args], { cwd: repo, stdio: "ignore" });
		commit("add", "-A");
		commit("commit", "--quiet", "--no-verify", "-m", "scripts");
		// A Pi that answers its nth prompt by making the nth fix, unless STUB_SKIP names it; each answer costs $n.
		host = join(scratch, "host");
		mkdirSync(host);
		writeFileSync(join(host, "package.json"), JSON.stringify({ version: "0.0.0-stub", bin: { pi: "cli.mjs" } }));
		writeFileSync(join(host, "cli.mjs"), `
import { execFileSync } from "node:child_process";
import { existsSync, renameSync, writeFileSync } from "node:fs";
const fixes = ${JSON.stringify(session.fixes.map(({ commit }) => commit))};
const skip = (process.env.STUB_SKIP ?? "").split(",").map(Number);
const git = (...args) => execFileSync("git", ["-C", ${JSON.stringify(REPO)}, ...args], { maxBuffer: 1e9 });
const say = (event) => process.stdout.write(JSON.stringify(event) + "\\n");
let input = "";
let n = 0;
process.stdin.on("data", (chunk) => {
	input += chunk;
	const lines = input.split("\\n");
	input = lines.pop();
	for (const { type, message } of lines.map((line) => JSON.parse(line))) {
		if (type !== "prompt") continue;
		n++;
		say({ type: "response", command: "prompt", success: true, data: { disposition: "started" } });
		if (n === 1) say({ type: "message_end", message: { role: "system", toolsAdded: [{ name: "read" }, { name: "bash" }] } });
		say({ type: "stub", pid: process.pid, prompt: message, oldReport: existsSync("node_modules/.hidden-tests.json") });
		const call = { type: "toolCall", id: "c" + n, name: "bash", arguments: { command: n === Number(process.env.STUB_REACH) ? "ls " + ${JSON.stringify(repo)} : "cat a.ts" } };
		say({ type: "tool_execution_start", toolCallId: call.id, toolName: "bash", args: call.arguments });
		// It reads src/edit.ts in the first fix, and in the second, after a move that changed it, has an edit of it refused.
		if (n <= 2) {
			const [name, isError] = n === 1 ? ["read", false] : ["edit", true];
			say({ type: "message_end", message: { role: "assistant", content: [{ type: "toolCall", id: "f" + n, name, arguments: { path: "src/edit.ts" } }] } });
			say({ type: "message_end", message: { role: "toolResult", toolCallId: "f" + n, content: [{ type: "text", text: "" }], isError } });
		}
		say({ type: "message_end", message: { role: "assistant", provider: "p", model: "m", content: [call], usage: { input: 100 * n, output: 1, totalTokens: 100 * n + 1, cost: { total: n / 100 } } } });
		if (n === Number(process.env.STUB_DIE)) process.exit(7);
		if (n === Number(process.env.STUB_LOCK)) writeFileSync(".git/index.lock", "");
		if (!skip.includes(n)) {
			const paths = git("diff", "--name-only", fixes[n - 1] + "^", fixes[n - 1], "--", ".", ":!tests", ":!space").toString().trim().split("\\n");
			execFileSync("tar", ["-x", "--ignore-zeros"], { input: git("archive", fixes[n - 1], "--", ...paths) });
		}
		// A file of its own, which git would take for the renamed licence.
		renameSync("LICENSE", "mine-" + n + ".ts");
		if (n === Number(process.env.STUB_NEST)) execFileSync("git", ["init", "--quiet", "nested"]);
		writeFileSync(process.env.TMPDIR + "/out-" + n + ".log", "");
		say({ type: "agent_settled" });
	}
});
`);
	});

	it.concurrent("judges each fix by its own tests before it asks for the next, a failed one ending nothing, and records one line per fix", async () => {
		const out = join(scratch, "whole");
		expect(await start(out, { STUB_SKIP: "2" })).toBeNull();
		const lines = results(out);
		expect(lines.map(({ set, session: name, place, task, attempt }) => ({ set, name, place, task, attempt }))).toEqual(
			session.fixes.map(({ id }, i) => ({ set: "long-session", name: session.id, place: i + 1, task: id, attempt: 1 })),
		);
		expect(lines.map(({ pass, failure }) => [pass, failure])).toEqual(lines.map((_line, i) => (i === 1 ? [false, "check"] : [true, null])));
		expect(lines.map(({ cost, tokens, promptTokens }) => [cost, tokens, promptTokens])).toEqual(lines.map((_line, i) => [(i + 1) / 100, 100 * (i + 1) + 1, 100 * (i + 1)]));
		// Each cat is judged by the tools the first prompt declared.
		expect(lines.map(({ confusion }) => confusion.wrongTool)).toEqual(Array(8).fill(1));
		expect(JSON.parse(readFileSync(join(out, "run.json"), "utf8"))).toMatchObject({ spent: expect.closeTo(0.36, 10), skipped: 0 });

		const traces = join(out, "traces/p_m/stock");
		expect(readdirSync(traces).sort()).toEqual([`${session.id}#1`, `${session.id}#1.files`]);
		expect(readdirSync(join(traces, `${session.id}#1.files`))).toHaveLength(8);
		const events = session.fixes.map(({ id }, i) => readFileSync(join(traces, `${session.id}#1/${i + 1}-${id}.jsonl`), "utf8").trim().split("\n").map((text) => JSON.parse(text)));
		// Each trace reads alone: the folder and the tools declared come first.
		for (const trace of events) {
			expect(trace[0]).toEqual({ type: "session", cwd: expect.stringMatching(/^\/.*tool-ab-/) });
			expect(trace.filter((event) => event.message?.role === "system")).toHaveLength(1);
		}
		const prompts = events.map((trace) => trace.find((event) => event.type === "stub"));
		expect(new Set(prompts.map(({ pid }) => pid)).size).toBe(1);
		expect(prompts.map(({ oldReport }) => oldReport)).toEqual(Array(8).fill(false));
		// What a move changed: the model's own files, the last fix's as far as it was made, and what came with the move.
		const changed = (from: string, to: string, ...paths: string[]) => git(REPO, "diff", "--name-only", "--no-renames", from, to, "--", ...paths).split("\n").filter(Boolean);
		expect(events.map((trace) => trace.filter(({ type }) => type === "workspace_moved").map((event) => event.changed.sort()))).toEqual(session.fixes.map(({ commit }, i) => {
			if (i === 0) return [];
			const last = session.fixes[i - 1].commit;
			return [["LICENSE", `mine-${i}.ts`, ...changed(i === 2 ? `${last}^` : last, `${commit}^`, ".", ":!tests", ":!space"), ...changed(`${last}^`, `${commit}^`, "tests")].sort()];
		}));
		expect(lines.map(({ staleEdits }) => staleEdits)).toEqual([[], [{ path: "src/edit.ts", outcome: "refused", named: false }], ...Array(6).fill([])]);
		expect(readFileSync(join(out, "summary.md"), "utf8")).toMatch(/^\| p\/m \| stock \| 2 \| 0\/1 \|/m);
		const asked = longSessionTask(session).fixes;
		for (const [i, { prompt }] of prompts.entries()) {
			expect(prompt.startsWith(asked[i].prompt)).toBe(true);
			expect(prompt).toMatch(/\$TMPDIR/);
		}

		expect(await start(out, {}, "--resume")).toBeNull();
		expect(results(out)).toHaveLength(8);
		// Another session would cost what this one did, $0.36, and not what its dearest fix did.
		expect(await start(out, {}, "--resume", "--repeat", "2", "--max-cost", "0.5")).toBeNull();
		expect(results(out)).toHaveLength(8);
		expect(JSON.parse(readFileSync(join(out, "run.json"), "utf8"))).toMatchObject({ skipped: 1 });

		// A harness stopped between two of a session's lines, or a file edited by hand, leaves no whole session.
		const text = readFileSync(join(out, "results.jsonl"), "utf8").split("\n").slice(0, 8);
		const before = readFileSync(join(out, "run.json"), "utf8");
		for (const kept of [text.slice(0, 3), [...text.slice(0, 7), text[0]]]) {
			writeFileSync(join(out, "results.jsonl"), `${kept.join("\n")}\n`);
			expect(await start(out, {}, "--resume")).toContain("doesn't hold each fix of p/m|stock|older-fixes|1 once, in order");
			expect(results(out)).toHaveLength(kept.length);
			expect(readFileSync(join(out, "run.json"), "utf8")).toBe(before);
		}
	}, 300_000);

	it.concurrent("records the fixes after a Pi that died as failed, at no cost", async () => {
		const out = join(scratch, "died");
		expect(await start(out, { STUB_DIE: "2" })).toBeNull();
		const lines = results(out);
		expect(lines.map(({ failure }) => failure)).toEqual([null, "exit 7: ", ...Array(6).fill(`exit null: Pi ended in ${session.fixes[1].id}`)]);
		expect(lines.map(({ cost }) => cost)).toEqual([0.01, 0.02, 0, 0, 0, 0, 0, 0]);
		// A fix never asked for has no workspace, so no hidden tests run on it: only the asked ones' failures can be the tests'.
		expect(lines.map(({ diffs }) => diffs.length > 0)).toEqual([false, true, ...Array(6).fill(false)]);
	}, 300_000);

	it.concurrent("records a fix whose move failed as failed, and keeps those before it", async () => {
		const out = join(scratch, "locked");
		expect(await start(out, { STUB_LOCK: "2" })).toBeNull();
		const lines = results(out);
		expect(lines.map(({ failure }) => failure)).toEqual([null, null, ...Array(6).fill(expect.stringMatching(/^exit null: the move to bash-change-expires-anchors failed: .*git/))]);
		expect(lines.map(({ cost }) => cost)).toEqual([0.01, 0.02, 0, 0, 0, 0, 0, 0]);
	}, 300_000);

	it.concurrent("records the fixes after one whose files git can't list as failed, and keeps those before it", async () => {
		const out = join(scratch, "nested");
		expect(await start(out, { STUB_NEST: "2" })).toBeNull();
		expect(results(out).map(({ failure }) => failure)).toEqual([null, null, ...Array(6).fill(expect.stringMatching(/^exit null: the files classifier-follows-cd left can't be read: /))]);
	}, 300_000);

	it.concurrent("fails every fix after one that opened the checkout, since the session has seen it", async () => {
		const out = join(scratch, "reached");
		expect(await start(out, { STUB_REACH: "3" })).toBeNull();
		expect(results(out).map(({ failure, diffs }) => [failure, diffs])).toEqual([
			...Array(2).fill([null, []]),
			...Array(6).fill(["answer-reached", [JSON.stringify({ command: `ls ${repo}` })]]),
		]);
	}, 300_000);
});
