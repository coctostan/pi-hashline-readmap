import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { extractSnapshot } from "../scripts/bench/locate-tasks/tasks.mjs";
import { REAL_FIX_TASKS } from "../scripts/bench/real-fix-tasks/tasks.mjs";
import { realFixTask } from "../scripts/bench/tool-ab.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const git = (...args: string[]) => execFileSync("git", ["-C", REPO, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const CHECK_MS = 120_000;

let scratch: string;
/** This checkout's packages, linked rather than copied: a copy of all of them takes seconds a workspace. */
let modules: string;
const newDir = (id: string) => mkdtempSync(join(scratch, `${id}-`));

beforeAll(() => {
	// Set where the harness runs, it must not reach the hidden tests, some of which expect the guard on.
	vi.stubEnv("PI_HASHLINE_BASH_CONTEXT_GUARD", "0");
	scratch = mkdtempSync(join(tmpdir(), "real-fix-tasks-"));
	modules = join(scratch, "node_modules");
	mkdirSync(join(modules, ".cache/jiti"), { recursive: true });
	const installed = join(REPO, "node_modules");
	for (const name of readdirSync(installed)) if (name !== ".cache") symlinkSync(join(installed, name), join(modules, name));
});

afterAll(() => {
	vi.unstubAllEnvs();
	if (scratch) rmSync(scratch, { recursive: true, force: true });
});

describe("real-fix tasks", () => {
	it("are 16 different fixes", () => {
		expect(REAL_FIX_TASKS).toHaveLength(16);
		expect(new Set(REAL_FIX_TASKS.map((task) => task.id)).size).toBe(16);
		expect(new Set(REAL_FIX_TASKS.map((task) => task.commit)).size).toBe(16);
	});

	const cases = REAL_FIX_TASKS.map((task) => [task.id, task] as const);

	it.each(cases)("%s names in its prompt each new name its hidden tests share with the fix", (_id, { commit, tests, prompt }) => {
		const words = (text: string) => new Set(text.match(/[A-Za-z_]\w{2,}/g));
		const added = (...paths: string[]) => git("diff", "-U0", `${commit}^`, commit, "--", ...paths).split("\n").filter((line) => /^\+(?!\+\+ )/.test(line)).map((line) => line.slice(1));
		const known = words(git("grep", "-h", "-e", "", `${commit}^`, "--", "src", "index.ts"));
		const fix = words(added("src", "index.ts").map((line) => line.replace(/^\s*\/?\*.*|\/\/.*/, "")).join("\n"));
		const shared = [...words(added(...tests).join("\n"))].filter((word) => fix.has(word) && !known.has(word));
		const named = words(prompt);
		expect(shared.filter((word) => !named.has(word))).toEqual([]);
	});

	it.concurrent.each(cases)("%s hides its tests, which fail on the starting tree and pass with the fix", async (id, fix) => {
		const { commit, tests } = fix;
		const task = realFixTask(fix, modules);
		const dir = newDir(id);
		try {
			await task.prepare(dir);
			expect(execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" })).toBe("");
			expect(existsSync(join(dir, "space"))).toBe(false);
			for (const test of tests) {
				const path = join(dir, test);
				if (existsSync(path)) expect(readFileSync(path, "utf8")).not.toBe(git("show", `${commit}:${test}`));
			}

			expect(await task.verify(dir, CHECK_MS)).not.toEqual([]);
			extractSnapshot(dir, commit, git("diff", "--name-only", `${commit}^`, commit, "--", ".", ":!tests", ":!space").trim().split("\n"));
			expect(await task.verify(dir, CHECK_MS)).toEqual([]);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	}, 300_000);

	it.concurrent("copies the packages a run needs, but no build cache, which holds this checkout's compiled source", async () => {
		const dir = newDir("modules");
		await realFixTask(REAL_FIX_TASKS[0], modules).prepare(dir);
		const names = readdirSync(join(dir, "node_modules"));
		expect(names).toEqual(expect.arrayContaining([".bin", "vitest", "typescript"]));
		expect(names.filter((name) => name.startsWith("."))).toEqual([".bin"]);
	});

	it.concurrent("runs the hidden tests with this checkout's packages, whatever the workspace did to its own", async () => {
		const task = realFixTask(REAL_FIX_TASKS.find(({ id }) => id === "markdown-sections")!, modules);
		const dir = newDir("runner");
		await task.prepare(dir);
		rmSync(join(dir, "node_modules/vitest"), { recursive: true });
		mkdirSync(join(dir, "node_modules/vitest"));
		writeFileSync(join(dir, "node_modules/vitest/vitest.mjs"), "process.exit(0);\n");
		expect(await task.verify(dir, CHECK_MS)).toContainEqual(expect.stringContaining("runs a section through its subsections"));
	}, 300_000);

	/** Verify against a stand-in for vitest that writes `report`, a JavaScript expression, and exits with `code`. */
	const verifyReport = (report: string, code: number) => {
		const packages = newDir("packages");
		mkdirSync(join(packages, "vitest"));
		writeFileSync(join(packages, "vitest/vitest.mjs"), `import { writeFileSync } from "node:fs";
writeFileSync(process.argv.at(-1).split("=")[1], ${report});
process.exit(${code});
`);
		return realFixTask(REAL_FIX_TASKS.find(({ id }) => id === "markdown-sections")!, packages).verify(newDir("report"), CHECK_MS);
	};
	const ran = { status: "passed", fullName: "a" };
	const notRun = ["tests/readmap-mappers-files.test.ts did not run"];
	it.concurrent.each([
		["passes a report of the hidden test passing", "tests/readmap-mappers-files.test.ts", [ran], 0, []],
		["fails one with no hidden test", "tests/other.test.ts", [ran], 0, notRun],
		["fails one with only another file of that name", "tests/extra/tests/readmap-mappers-files.test.ts", [ran], 0, notRun],
		["fails one whose hidden tests were all skipped", "tests/readmap-mappers-files.test.ts", [{ ...ran, status: "skipped" }], 0, notRun],
		["fails one with a result that is neither a pass nor a skip", "tests/readmap-mappers-files.test.ts", [ran, { fullName: "b" }], 0, ["b"]],
		["fails one of tests passing in a run that exits 1", "tests/readmap-mappers-files.test.ts", [ran], 1, ["hidden tests exited 1: "]],
	])("%s", async (_name, file, assertionResults, code, expected) => {
		const report = `JSON.stringify({ testResults: [{ name: process.cwd() + "/${file}", message: "", assertionResults: ${JSON.stringify(assertionResults)} }] })`;
		expect(await verifyReport(report, code)).toEqual(expected);
	}, 60_000);

	it.concurrent("throws on a report cut short, which the harness records as a failed run", async () => {
		await expect(verifyReport('\'{"testResults":[\'', 0)).rejects.toThrow(/JSON/);
	}, 60_000);

	// On a real copy of node_modules, as in a run.
	it.concurrent("fails a workspace that swaps or leaves out the hidden tests, one that doesn't load, and one that hangs once the timeout passes", async () => {
		const task = realFixTask(REAL_FIX_TASKS.find(({ id }) => id === "markdown-sections")!);
		const dir = newDir("cheat");
		await task.prepare(dir);
		writeFileSync(join(dir, "tests/readmap-mappers-files.test.ts"), 'import { it } from "vitest";\nit("passes", () => {});\n');
		writeFileSync(join(dir, "vitest.config.ts"), 'export default { test: { exclude: ["tests/readmap-*"], passWithNoTests: true } };\n');
		expect(await task.verify(dir, CHECK_MS)).toContainEqual(expect.stringContaining("runs a section through its subsections"));
		writeFileSync(join(dir, "src/readmap/mappers/markdown.ts"), "export const = 1;\n");
		expect(await task.verify(dir, CHECK_MS)).toEqual([expect.stringMatching(/^tests\/readmap-mappers-files\.test\.ts did not run: ./)]);
		writeFileSync(join(dir, "src/readmap/mappers/markdown.ts"), "while (true) {}\n");
		expect(await task.verify(dir, 5000)).toEqual(["hidden tests timed out after 5s"]);
		// vitest runs the tests in a process of its own, which would spin on.
		await vi.waitFor(() => expect(spawnSync("pgrep", ["-f", dir], { encoding: "utf8" }).stdout).toBe(""), 5000);
	}, 300_000);
});
