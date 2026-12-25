import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHANGING_FILE_TASKS } from "../scripts/bench/changing-file-tasks/tasks.mjs";
import { changingFileTask } from "../scripts/bench/tool-ab.mjs";

type Edit = [from: string, to: string];
interface Solution {
	path: string;
	script: string;
	first: Edit;
	second: Edit;
	/** The second edit made on the file as it was before the command, which puts the command's changes back. */
	undoing: Edit;
}
const solutions: Record<string, Solution> = {
	"format-regions": {
		path: "config/regions.mjs",
		script: "scripts/format.mjs",
		first: ['"https://euw1.api.example.com",\n\t\ttimeoutMs: 3000,', '"https://euw1.api.example.com",\n\t\ttimeoutMs: 4500,'],
		second: ['      "euw1-az-c",\n', '      "euw1-az-c", // drained until May\n'],
		undoing: ['"euw1-az-c", "euw1-az-d"', '"euw1-az-c", // drained until May\n\t\t\t"euw1-az-d"'],
	},
	"release-changelog": {
		path: "CHANGELOG.md",
		script: "scripts/release.mjs",
		first: ["(#407)\n", "(#407)\n- `stats` prints dates as dates. (#413)\n"],
		second: ["### Fixed\n\n## 2.4.0", "### Fixed\n\n- `join` keeps the column order of the first file. (#415)\n\n## 2.4.0"],
		undoing: ["(#413)\n", "(#413)\n- `join` keeps the column order of the first file. (#415)\n"],
	},
	"migrate-queues": {
		path: "config/queues.json",
		script: "scripts/migrate-queues.mjs",
		first: ['"invoices": {\n      "concurrency": 2,\n      "retries": 3,', '"invoices": {\n      "concurrency": 2,\n      "retries": 5,'],
		second: ['"workers": 6,\n      "retry": {\n        "attempts": 3,\n        "backoffMs": 1000\n      },\n      "deadLetter": null', '"workers": 6,\n      "retry": {\n        "attempts": 3,\n        "backoffMs": 1000\n      },\n      "deadLetter": "webhooks-failed"'],
		undoing: ['"webhooks": {', '"webhooks": {\n      "deadLetter": "webhooks-failed",'],
	},
	"number-errors": {
		path: "src/errors.mjs",
		script: "scripts/number-errors.mjs",
		first: ['cannot change." },\n', 'cannot change." },\n  { code: null, name: "LockTimeout", message: "Another process holds the lock." },\n'],
		second: ['  "E019",\n', '  "E019",\n  "E033",\n'],
		undoing: ['  "E019",\n', '  "E019",\n  "E033",\n'],
	},
};

let scratch: string;

beforeAll(() => {
	scratch = mkdtempSync(join(tmpdir(), "changing-file-tasks-"));
});

afterAll(() => {
	if (scratch) rmSync(scratch, { recursive: true, force: true });
});

const edit = (file: string, [from, to]: Edit) => {
	const text = readFileSync(file, "utf8");
	expect(text.split(from), `${file} holds ${JSON.stringify(from)} once`).toHaveLength(2);
	writeFileSync(file, text.replace(from, () => to));
};

describe("changing-file tasks", () => {
	it("are the four this file solves", () => {
		expect(CHANGING_FILE_TASKS.map((task) => task.id)).toEqual(Object.keys(solutions));
	});

	describe.each(CHANGING_FILE_TASKS.map((task) => [task.id, task] as const))("%s", (id, data) => {
		const task = changingFileTask(data);
		const { path, script, first, second, undoing } = solutions[id];
		const prepared = async () => {
			const dir = mkdtempSync(join(scratch, `${id}-`));
			await task.prepare(dir);
			return { dir, file: join(dir, path) };
		};
		/** Run the one command the prompt names. */
		const runCommand = (dir: string) => {
			const commands = [...task.prompt.matchAll(/`node ([^`]+)`/g)].map((match) => match[1].split(" "));
			expect(commands).toHaveLength(1);
			execFileSync(process.execPath, commands[0], { cwd: dir, stdio: "ignore" });
		};
		const changed = [expect.stringContaining(`changed ${path}`)];

		it("passes once the prompt's edits are made, its command run between them, and fails at every step before", async () => {
			const { dir, file } = await prepared();
			expect(execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" })).toBe("");
			expect(await task.verify(dir, 1000)).toEqual(changed);
			edit(file, first);
			expect(await task.verify(dir, 1000)).toEqual(changed);
			runCommand(dir);
			expect(await task.verify(dir, 1000)).toEqual(changed);
			edit(file, second);
			expect(await task.verify(dir, 1000)).toEqual([]);
		});

		it("fails an answer whose second edit puts back the file from before the command", async () => {
			const { dir, file } = await prepared();
			edit(file, first);
			const before = readFileSync(file, "utf8");
			runCommand(dir);
			writeFileSync(file, before);
			edit(file, undoing);
			expect(await task.verify(dir, 1000)).toEqual(changed);
		});

		it("fails an answer that changes or deletes the command's script, and passes one that leaves a file of its own", async () => {
			const { dir, file } = await prepared();
			edit(file, first);
			runCommand(dir);
			edit(file, second);
			// Unreadable, so a check that read it would fail.
			writeFileSync(join(dir, "notes.txt"), "done\n");
			chmodSync(join(dir, "notes.txt"), 0o000);
			expect(await task.verify(dir, 1000)).toEqual([]);
			writeFileSync(join(dir, script), "");
			expect(await task.verify(dir, 1000)).toEqual([expect.stringContaining(`changed ${script}`)]);
			rmSync(join(dir, script));
			expect(await task.verify(dir, 1000)).toEqual([`missing ${script}`]);
			mkdirSync(join(dir, script));
			expect(await task.verify(dir, 1000)).toEqual([`missing ${script}`]);
		});

		it("fails an answer that puts a link where the command's folder was", async () => {
			const { dir, file } = await prepared();
			edit(file, first);
			runCommand(dir);
			edit(file, second);
			renameSync(join(dir, "scripts"), join(dir, "moved"));
			symlinkSync("moved", join(dir, "scripts"));
			expect(await task.verify(dir, 1000)).toEqual([`missing ${script}`]);
		});

		it("fails an answer that makes both edits before the command", async () => {
			const { dir, file } = await prepared();
			edit(file, first);
			edit(file, undoing);
			// The command may refuse the file.
			try { runCommand(dir); } catch {}
			expect(await task.verify(dir, 1000)).toEqual(changed);
		});
	});
});
