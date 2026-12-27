#!/usr/bin/env node
/**
 * A/B of tool arms: does an agent do better with this extension's `find`, `ls` and `grep`, or with
 * bash (tools-vs-bash (Each search tool earns its place over bash)), and with its `read`, `edit`
 * and `write`, or with Pi's own or bash (read-edit-ab (Read and edit are measured against the
 * alternatives)), or with bash alone, with or without `codemode` (hashline-worth (Hashline is tested
 * against bash and plain Pi))? Each run is one task in a fresh workspace, through the
 * selected host's own Pi CLI (PI_COMPAT_HOST, else the locked Pi), headless (`pi -p --mode json`).
 * The system prompt names the host's docs, so a host inside this checkout is replaced by its version
 * installed under ~/.cache/pi-hashline-readmap/bench-hosts, and a run after which the checkout's tree
 * differs fails and stops the harness:
 *
 *   stock             stock Pi: read, bash, edit, write
 *   extension         this checkout's index.ts, its default tools plus ls and find (--tools +ls,+find),
 *                     the set the pilot ran before ruling 0008 deferred them
 *   no-ls-find        the extension with --exclude-tools ls,find
 *   no-ls-find-grep   the extension with --exclude-tools ls,find,grep
 *   pi-edit           no-ls-find with PI_HASHLINE_BUILTIN=edit,write: Pi's edit and write
 *   pi-read           no-ls-find with PI_HASHLINE_BUILTIN=read: Pi's read
 *   pi-read-edit      no-ls-find with PI_HASHLINE_BUILTIN=read,edit,write: Pi's three
 *   bash-read-edit    the extension with --exclude-tools ls,find,read,edit,write: bash in their place
 *   bash-only         stock Pi with --exclude-tools read,edit,write: bash alone
 *   scripting         bash-only plus Pi's codemode (-e builtin:codemode --tools +codemode)
 *   pi-codemode       stock Pi plus codemode
 *   hashline-codemode the extension's defaults plus codemode
 *
 * An arm is what it declares: text in another tool naming an excluded one, and bash's hints, stay.
 *
 * This checkout and its GitHub repository may hold a task's answer, so a run with a tool call that
 * names either, a codemode script's calls among them, fails as `answer-reached`.
 *
 * Tasks: the locate-first tasks (scripts/bench/locate-tasks), each on the pinned snapshot
 * committed into a fresh git repo and scored by its checker in a child process; past fixes of this
 * repo (scripts/bench/real-fix-tasks), each on the tree before the fix, scored by the fix's own
 * tests, which arrive once the model is done; edits to a file that a command rewrites between them
 * (scripts/bench/changing-file-tasks), scored byte-exact; long sessions (long-sessions (Long sessions show
 * whether Hashline helps)), eight of the past fixes in a row in one Pi process, each judged before the
 * next is asked for, the workspace moved to the next fix's starting tree between them; and an Explicit Edit control
 * (scripts/bench/explicit-edit.mjs), scored byte-exact. Each task and model runs every arm back to
 * back, the arm order rotating; every first repeat runs before any second.
 *
 * A run is launched only while the spent cost plus, for it and each run in flight, the most any
 * run has cost stays within --max-cost; until one run finishes, one runs alone.
 *
 * Usage:
 *   node scripts/bench/tool-ab.mjs --models openai-codex/gpt-6-luna --max-cost 1
 *   node scripts/bench/tool-ab.mjs --models openai-codex/gpt-6-luna --tasks ansi-cursor-codes --repeat 2 --max-cost 0.5
 *
 * A long session is one run of the schedule and the cap, and writes one result line per fix, with the edits it made on
 * an outdated view of a file (`staleEdits`); summary.md then has a table by place in the session.
 *
 * Options:
 *   --models LIST        Comma-separated Pi models (required)
 *   --max-cost USD       Spending cap for the whole run, resumed runs included (required)
 *   --arms LIST          Comma-separated arms (default: all)
 *   --tasks IDS          Comma-separated task ids from any set, or the names `locate` (every locate
 *                        task), `real-fix` (every past fix), `long-session` (both sessions of
 *                        eight), `changing-file` (every file that changes midway) and
 *                        `edit-sample` (one Explicit Edit task per family, as
 *                        explicit-edit.mjs --sample 1 picks) (default: every locate task and
 *                        the Explicit Edit control tasks)
 *   --repeat N           Runs of every (task, model, arm) (default: 2)
 *   --concurrency N      Parallel Pi processes (default: 2)
 *   --timeout S          Seconds per run, in a long session per fix (default: 300)
 *   --thinking LEVEL     Pi thinking level (default: off)
 *   --out DIR            Results directory (default: tmp/bench-results/tool-ab-<timestamp>); one
 *                        that holds results needs --resume
 *   --resume             Skip runs already in DIR/results.jsonl, counting their cost; refused when
 *                        the host, the extension's tree, a provider extension, the snapshot,
 *                        thinking or timeout changed
 *   --provider-extension PATH   Extra extension that provides the model (repeatable)
 *   --bench-dir DIR      Explicit Edit checkout (default: tmp/explicit-edit-benchmark, cloned if missing)
 *   --list               Print the selected task ids and exit
 *
 * Writes DIR/run.json (options, host, each extension's commit, the total spent), DIR/results.jsonl (one line per run),
 * DIR/traces/<model>/<arm>/<task>#<repeat>.jsonl (a session's: <session>#<repeat>/<place>-<fix>.jsonl), beside it in
 * <task>#<repeat>.files/ the files the run left in its TMPDIR, such as the full outputs a trace names, and DIR/summary.md.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, constants, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cp, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { selectCompatHost } from "../pi-compat-host.mjs";
import { escapeRegExp, scoreSession, scoreStaleEdits } from "./confusion.mjs";
import { CHANGING_FILE_TASKS } from "./changing-file-tasks/tasks.mjs";
import { describeByteDiff, ensureBenchCheckout, loadTasks, providerExtensions, readTree, selectTasks as sampleEditTasks, verifyTree, writeTree } from "./explicit-edit.mjs";
import { runPi, startPi, summarizeEvents } from "./lib.mjs";
import { extractSnapshot, SNAPSHOT, TASKS } from "./locate-tasks/tasks.mjs";
import { LONG_SESSIONS, REAL_FIX_TASKS } from "./real-fix-tasks/tasks.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CHECK_SCRIPT = join(REPO, "scripts/bench/locate-tasks/check.mjs");
const CHECK_TIMEOUT_MS = 60_000;

const LS_FIND = ["ls", "find"];
const READ_EDIT_WRITE = ["read", "edit", "write"];
/** `builtins` are Pi's own extensions, off under --no-extensions; `tools` adds to the defaults (`+ls` declares a deferred tool); `env`'s PI_HASHLINE_BUILTIN leaves those tools to Pi's built-ins. */
export const ARMS = [
	{ name: "stock", extension: false, builtins: [], exclude: [], tools: [], env: {} },
	{ name: "extension", extension: true, builtins: [], exclude: [], tools: ["+ls", "+find"], env: {} },
	{ name: "no-ls-find", extension: true, builtins: [], exclude: LS_FIND, tools: [], env: {} },
	{ name: "no-ls-find-grep", extension: true, builtins: [], exclude: [...LS_FIND, "grep"], tools: [], env: {} },
	{ name: "pi-edit", extension: true, builtins: [], exclude: LS_FIND, tools: [], env: { PI_HASHLINE_BUILTIN: "edit,write" } },
	{ name: "pi-read", extension: true, builtins: [], exclude: LS_FIND, tools: [], env: { PI_HASHLINE_BUILTIN: "read" } },
	{ name: "pi-read-edit", extension: true, builtins: [], exclude: LS_FIND, tools: [], env: { PI_HASHLINE_BUILTIN: "read,edit,write" } },
	{ name: "bash-read-edit", extension: true, builtins: [], exclude: [...LS_FIND, ...READ_EDIT_WRITE], tools: [], env: {} },
	{ name: "bash-only", extension: false, builtins: [], exclude: READ_EDIT_WRITE, tools: [], env: {} },
	{ name: "scripting", extension: false, builtins: ["codemode"], exclude: READ_EDIT_WRITE, tools: ["+codemode"], env: {} },
	{ name: "pi-codemode", extension: false, builtins: ["codemode"], exclude: [], tools: ["+codemode"], env: {} },
	{ name: "hashline-codemode", extension: true, builtins: ["codemode"], exclude: [], tools: ["+codemode"], env: {} },
];

/** The Explicit Edit control: three families at three scales, where the prompt names every file. */
const DEFAULT_EDIT_TASKS = ["unique-1000-plain", "multi-file-1-unicode", "replace-block-10-unicode"];

// ─── Tasks ──────────────────────────────────────────────────────────────────

/** Run a check with this Node, in a process group of its own, since it runs model-written code that may hang; null when the timeout killed it. */
function runCheck(args, timeoutMs, options = {}) {
	return new Promise((done) => {
		const child = spawn(process.execPath, args, { ...options, detached: true, stdio: ["ignore", "pipe", "pipe"] });
		let stdout = "";
		let stderr = "";
		child.stdout.on("data", (d) => (stdout += d));
		child.stderr.on("data", (d) => (stderr += d));
		const timer = setTimeout(() => {
			try { process.kill(-child.pid, "SIGKILL"); } catch {}
			// Not on close, which waits for any process that left the group with the output open.
			done(null);
		}, timeoutMs);
		child.on("close", (code) => {
			clearTimeout(timer);
			done({ code, stdout, stderr });
		});
	});
}

const checkExited = (what, { code, stderr }) => `${what} exited ${code}: ${stderr.trim().split("\n").at(-1) ?? ""}`.slice(0, 300);

/**
 * The files of a workspace outside `.git` and `node_modules`, each path with a hash of its content, or null for one
 * that can't be read. It never throws, whatever a model left there, so that a session goes on; git's own listing would.
 */
function fileHashes(dir) {
	const hashes = new Map();
	const walk = (folder) => {
		let entries = [];
		try { entries = readdirSync(join(dir, folder), { withFileTypes: true }); } catch {}
		for (const entry of entries) {
			const path = join(folder, entry.name);
			if (entry.isDirectory()) {
				if (entry.name !== ".git" && entry.name !== "node_modules") walk(path);
				continue;
			}
			// A link has no content of its own, and reading a pipe would hang.
			let hash = "no regular file";
			if (entry.isFile()) try { hash = shortHash(readFileSync(join(dir, path))); } catch { hash = null; }
			hashes.set(path, hash);
		}
	};
	walk("");
	return hashes;
}

/** The paths whose file differs between two `fileHashes`, or is in one alone; one that couldn't be read isn't known to differ. */
const changedFiles = (before, after) => [...new Set([...before.keys(), ...after.keys()])].filter((path) => {
	const unknown = before.has(path) && after.has(path) && (before.get(path) === null || after.get(path) === null);
	return !unknown && before.get(path) !== after.get(path);
});

/** Commit a workspace, into a fresh repo when it has none, so git works as in a real checkout. */
function commitWorkspace(dir, message) {
	// No auto-maintenance: commit would detach a repack that writes into the workspace while runOne removes it (ENOTEMPTY).
	const git = (...args) => execFileSync("git", ["-c", "user.name=bench", "-c", "user.email=bench@localhost", "-c", "commit.gpgsign=false", "-c", "maintenance.auto=false", ...args], { cwd: dir, stdio: "ignore" });
	git("init", "--quiet");
	git("add", "-A");
	git("commit", "--quiet", "--no-verify", "--allow-empty", "-m", message);
}

/** A locate task on the snapshot, checked in a child process. */
export function locateTask(task) {
	return {
		set: "locate",
		id: task.id,
		prompt: task.prompt,
		prepare: (dir) => {
			extractSnapshot(dir);
			commitWorkspace(dir, `snapshot ${SNAPSHOT}`);
		},
		verify: async (dir, timeoutMs) => {
			const check = await runCheck([CHECK_SCRIPT, task.id, dir], timeoutMs);
			if (!check) return [`check timed out after ${timeoutMs / 1000}s`];
			let failures;
			try { failures = JSON.parse(check.stdout); } catch {}
			return check.code === 0 && Array.isArray(failures) ? failures : [checkExited("check", check)];
		},
	};
}

/**
 * A past fix: the tree before it, less `space/`, where its plan sits, and with today's node_modules, so a model can
 * run tests. The fix's tests replace the workspace's only once the model is done.
 */
export function realFixTask(task, modules = realpathSync(join(REPO, "node_modules"))) {
	const copyModules = (dir) => cp(modules, join(dir, "node_modules"), {
		recursive: true,
		verbatimSymlinks: true,
		mode: constants.COPYFILE_FICLONE,
		// The build caches there hold this checkout's compiled source, so the fix too.
		filter: (path) => !/^\.(?!bin(?:$|[\\/]))/.test(relative(modules, path)),
	});
	return {
		set: "real-fix",
		id: task.id,
		prompt: task.prompt,
		prepare: async (dir) => {
			extractSnapshot(dir, `${task.commit}^`, [".", ":!space"]);
			commitWorkspace(dir, "snapshot");
			await copyModules(dir);
		},
		verify: async (dir, timeoutMs) => {
			// The config and the packages too, so nothing the model did to them decides what runs.
			extractSnapshot(dir, task.commit, ["tests", "vitest.config.ts"]);
			await rm(join(dir, "node_modules"), { recursive: true, force: true });
			await copyModules(dir);
			const report = join(dir, "node_modules/.hidden-tests.json");
			// A PI_* set where the harness runs, such as PI_HASHLINE_BASH_CONTEXT_GUARD, would change what the tests see.
			const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("PI_")));
			const check = await runCheck(["node_modules/vitest/vitest.mjs", "run", ...task.tests, "--reporter=json", `--outputFile=${report}`], timeoutMs, { cwd: dir, env });
			if (!check) return [`hidden tests timed out after ${timeoutMs / 1000}s`];
			if (!existsSync(report)) return [checkExited("hidden tests", check)];
			const { testResults: files } = JSON.parse(readFileSync(report, "utf8"));
			const root = realpathSync(dir);
			const problems = task.tests.flatMap((test) => {
				const file = files.find((candidate) => relative(root, candidate.name) === test);
				const results = file?.assertionResults.filter(({ status }) => !["skipped", "pending", "todo", "disabled"].includes(status)) ?? [];
				// A file that doesn't load has no results, only its error.
				if (!results.length) return [`${test} did not run${file?.message ? `: ${file.message}` : ""}`.slice(0, 300)];
				return results.filter(({ status }) => status !== "passed").map(({ fullName }) => `${fullName}`);
			});
			if (problems.length) return problems;
			return check.code === 0 ? [] : [checkExited("hidden tests", check)];
		},
	};
}

const MERGED_PROMPT = "Your last change has been reviewed and merged with other work, and this checkout is now at the result. Here is the next change.";

/**
 * Past fixes for one session, each a `realFixTask` whose `prepare`, from the second on, moves the workspace there
 * from where the fix before it left it: only its git history stays, with the move as one commit.
 */
export function longSessionTask({ id, fixes }, modules) {
	return {
		set: "long-session",
		id,
		fixes: fixes.map((fix, i) => {
			const task = realFixTask(fix, modules);
			if (i === 0) return task;
			return {
				...task,
				prompt: `${MERGED_PROMPT}\n\n${task.prompt}`,
				prepare: async (dir) => {
					for (const name of readdirSync(dir)) if (name !== ".git") await rm(join(dir, name), { recursive: true, force: true, maxRetries: 3 });
					await task.prepare(dir);
				},
			};
		}),
	};
}

/** A file that a command rewrites midway: its folder's start tree, which must end with the files of its expected tree and no other change. */
export function changingFileTask(task) {
	const tree = (name) => join(REPO, "scripts/bench/changing-file-tasks", task.id, name);
	return {
		set: "changing-file",
		id: task.id,
		prompt: task.prompt,
		prepare: async (dir) => {
			await cp(tree("start"), dir, { recursive: true });
			commitWorkspace(dir, "start");
		},
		verify: async (dir) => {
			const expected = new Map([...readTree(tree("start")), ...readTree(tree("expected"))]);
			// Only these paths are read, and never through a link: a file the model adds undoes nothing, and reading one, such as a pipe, may hang.
			return [...expected].flatMap(([path, want]) => {
				const file = join(dir, path);
				const isOwnFile = lstatSync(file, { throwIfNoEntry: false })?.isFile() && realpathSync(file) === join(realpathSync(dir), path);
				if (!isOwnFile) return [`missing ${path}`];
				const got = readFileSync(file);
				return got.equals(want) ? [] : [`changed ${path}${describeByteDiff(got, want)}`];
			});
		},
	};
}

/** An Explicit Edit task: its input tree, compared byte-exact with its expected tree, so no `.git`. */
function editTask(task) {
	return {
		set: "edit",
		id: task.id,
		prompt: task.prompt,
		prepare: (dir) => writeTree(dir, task.input),
		verify: async (dir) => verifyTree(dir, task.expected),
	};
}

async function selectTasks(opts) {
	const locate = TASKS.map(locateTask);
	const own = [...locate, ...REAL_FIX_TASKS.map((task) => realFixTask(task)), ...LONG_SESSIONS.map((session) => longSessionTask(session)), ...CHANGING_FILE_TASKS.map(changingFileTask)];
	const wanted = opts.tasks ?? [...locate.map((task) => task.id), ...DEFAULT_EDIT_TASKS];
	const needsEdit = wanted.some((id) => !own.some((task) => task.id === id || task.set === id));
	const benchCommit = needsEdit ? ensureBenchCheckout(opts.benchDir) : null;
	const editTasks = needsEdit ? await loadTasks(opts.benchDir) : [];
	const byId = new Map([...own, ...editTasks.map(editTask)].map((task) => [task.id, task]));
	// Names --tasks takes for a set: every task of an own set, or one Explicit Edit task per family as explicit-edit.mjs's --sample 1 picks.
	const sets = new Map([...Map.groupBy(own, (task) => task.set), ["edit-sample", sampleEditTasks(editTasks, { sample: 1 })]]);
	const tasks = wanted.flatMap((id) => sets.get(id)?.map((task) => task.id) ?? [id]).map((id) => {
		const task = byId.get(id);
		if (!task) throw new Error(`Unknown task id: ${id}`);
		return task;
	});
	return { tasks, benchCommit };
}

// ─── Scheduling ─────────────────────────────────────────────────────────────

/** Every arm of one task and model back to back, the arm order rotating; every first repeat before any second. */
export function planJobs({ tasks, arms, models, repeat }) {
	const jobs = [];
	let group = 0;
	for (let attempt = 1; attempt <= repeat; attempt++) {
		for (const task of tasks) for (const model of models) {
			const start = group++ % arms.length;
			for (let i = 0; i < arms.length; i++) jobs.push({ task, model, attempt, arm: arms[(start + i) % arms.length] });
		}
	}
	return jobs;
}

/**
 * Run jobs at most `concurrency` at a time, launching one only while `spent` plus, for it and each run
 * in flight, `maxRunCost` (the most any run has cost) stays within `maxCost`; with no cost known yet,
 * one runs alone. A worker that throws fails the whole run once the runs in flight finish.
 * shortcut: a run can cost more than any before it, so the total can pass the cap by that excess per
 * run in flight; kill the runs in flight at the cap if a pilot overshoots.
 */
export function runJobs(jobs, { concurrency, maxCost, spent, maxRunCost }, worker) {
	return new Promise((resolvePromise, rejectPromise) => {
		let next = 0;
		let inFlight = 0;
		let failure = null;
		const admit = () => (maxRunCost === null ? inFlight === 0 && spent < maxCost : spent + (inFlight + 1) * maxRunCost <= maxCost);
		const pump = () => {
			while (!failure && next < jobs.length && inFlight < concurrency && admit()) {
				const job = jobs[next++];
				inFlight++;
				Promise.resolve()
					.then(() => worker(job))
					.then(
						(result) => {
							spent += result.cost;
							maxRunCost = Math.max(maxRunCost ?? 0, result.cost);
						},
						(error) => { failure ??= error; },
					)
					.finally(() => {
						inFlight--;
						pump();
					});
			}
			if (inFlight > 0) return;
			if (failure) rejectPromise(failure);
			else resolvePromise({ spent, skipped: jobs.length - next });
		};
		pump();
	});
}

// ─── Scoring ────────────────────────────────────────────────────────────────

const EDIT_FAILURES = ["anchor", "text", "arguments", "other"];

/** The event summary plus the confusion signals of a `pi --mode json` stream. */
export function scoreRun(stdout) {
	const { calls, tasks, editedFiles } = scoreSession(stdout);
	const count = (flag) => calls.filter((call) => call[flag]).length;
	const edits = calls.filter((call) => call.tool === "edit");
	const landed = edits.filter((call) => call.resultBytes !== null && !call.error).length;
	return {
		...summarizeEvents(stdout),
		confusion: {
			errors: count("error"),
			rejected: count("rejected"),
			redundant: count("redundant"),
			wrongTool: count("wrongTool"),
			callsBeforeTouch: tasks[0]?.callsBeforeTouch ?? null,
			edits: edits.length,
			editFailures: Object.fromEntries(EDIT_FAILURES.map((kind) => [kind, edits.filter((call) => call.editFailure === kind).length])),
			callsPerLandedEdit: landed ? edits.length / landed : null,
			readsBeforeEdit: editedFiles.length ? editedFiles.reduce((sum, file) => sum + file.readsBefore, 0) / editedFiles.length : null,
		},
	};
}

const GITHUB_REPO = "coctostan/pi-hashline-readmap";

/**
 * The arguments, cut to the text around the name, of the first tool call that names `repo` or its GitHub
 * repository, where a task's fix can be read, else null. A checkout under `home` is also named by `~/` and `$HOME/`.
 * shortcut: a relative path into the checkout, or its name built inside a shell command, goes unseen, and a call
 * that only writes the repository's name counts; read the call in `diffs` if a trace looks wrongly judged.
 */
export function answerCall(stdout, { repo, home } = { repo: REPO, home: homedir() }) {
	const fromHome = relative(home, repo);
	// The arguments are JSON, so a quote that closes "$HOME" comes escaped.
	const checkout = fromHome.startsWith("..") ? escapeRegExp(repo) : `(${escapeRegExp(home)}|~|\\$HOME|\\$\\{HOME\\})(\\\\")?/${escapeRegExp(fromHome)}`;
	// No folder before the path (a copy at /tmp/Users/…), and no longer name after either.
	const names = new RegExp(`((?<!/[\\w.-]*[\\w-])${checkout}|(?<![\\w.-])${escapeRegExp(GITHUB_REPO)}(\\.git)?)(?![\\w+~-]|\\.+\\w)`, "i");
	for (const line of stdout.split("\n")) {
		let event;
		try { event = JSON.parse(line); } catch { continue; }
		if (event.type !== "tool_execution_start") continue;
		const args = JSON.stringify(event.args) ?? "";
		const found = names.exec(args);
		if (found) return args.slice(Math.max(0, found.index - 150), found.index + 150);
	}
	return null;
}

const SETS = ["locate", "real-fix", "long-session", "changing-file", "edit"];
/** Each metric of one run; null leaves the run out of that metric. */
const METRICS = {
	pass: (run) => Number(run.pass),
	inputTokens: (run) => run.inputTokens,
	outputTokens: (run) => run.tokens - run.inputTokens,
	cost: (run) => run.cost,
	wallTime: (run) => run.durationMs / 1000,
	toolCalls: (run) => Object.values(run.toolCalls).reduce((sum, n) => sum + n, 0),
	errors: (run) => run.confusion.errors,
	rejected: (run) => run.confusion.rejected,
	redundant: (run) => run.confusion.redundant,
	wrongTool: (run) => run.confusion.wrongTool,
	callsBeforeTouch: (run) => run.confusion.callsBeforeTouch,
	edits: (run) => run.confusion.edits,
	...Object.fromEntries(EDIT_FAILURES.map((kind) => [kind, (run) => run.confusion.editFailures[kind]])),
	callsPerLandedEdit: (run) => run.confusion.callsPerLandedEdit,
	readsBeforeEdit: (run) => run.confusion.readsBeforeEdit,
	promptTokens: (run) => run.promptTokens ?? null,
	reads: (run) => run.toolCalls.read ?? 0,
	refused: (run) => EDIT_FAILURES.reduce((sum, kind) => sum + run.confusion.editFailures[kind], 0),
	staleEdits: (run) => run.staleEdits?.length ?? null,
	staleRefused: (run) => run.staleEdits?.filter((edit) => edit.outcome === "refused").length ?? null,
	staleNamed: (run) => run.staleEdits?.filter((edit) => edit.named).length ?? null,
};
const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);

/** An arm's place in ARMS; a name ARMS no longer holds comes last. */
const armIndex = (name) => {
	const index = ARMS.findIndex((arm) => arm.name === name);
	return index === -1 ? ARMS.length : index;
};

/** One row per task set, model and arm: each metric's mean per run, and its spread between the repeats' means. */
export function summarizeRuns(results) {
	const groups = new Map();
	for (const run of results) {
		const key = `${run.set}|${run.model}|${run.arm}`;
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key).push(run);
	}
	const models = [...new Set(results.map((run) => run.model))];
	const order = ({ set, model, arm }) => [SETS.indexOf(set), models.indexOf(model), armIndex(arm)];
	return [...groups.values()]
		.sort((a, b) => {
			const [x, y] = [order(a[0]), order(b[0])];
			return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
		})
		.map((runs) => {
			const attempts = [...new Set(runs.map((run) => run.attempt))];
			const metrics = Object.fromEntries(Object.entries(METRICS).map(([name, of]) => {
				const values = (subset) => subset.map(of).filter((value) => value !== null);
				const perRepeat = attempts.map((attempt) => mean(values(runs.filter((run) => run.attempt === attempt)))).filter((value) => value !== null);
				return [name, { mean: mean(values(runs)), spread: perRepeat.length > 1 ? Math.max(...perRepeat) - Math.min(...perRepeat) : null }];
			}));
			return {
				set: runs[0].set,
				model: runs[0].model,
				arm: runs[0].arm,
				runs: runs.length,
				repeats: attempts.length,
				passed: runs.filter((run) => run.pass).length,
				totalCost: runs.reduce((sum, run) => sum + run.cost, 0),
				metrics,
			};
		});
}

/** Each column: metric, header, decimals, scale, prefix, suffix. */
const COLUMNS = [
	["pass", "Rate", 1, 100, "", "%"],
	["inputTokens", "Input tokens", 0, 1, "", ""],
	["outputTokens", "Output tokens", 0, 1, "", ""],
	["cost", "Cost", 4, 1, "$", ""],
	["wallTime", "Wall s", 1, 1, "", ""],
	["toolCalls", "Tool calls", 1, 1, "", ""],
	["errors", "Errors", 2, 1, "", ""],
	["rejected", "Rejected", 2, 1, "", ""],
	["redundant", "Redundant", 2, 1, "", ""],
	["wrongTool", "Wrong tool", 2, 1, "", ""],
	["callsBeforeTouch", "Calls before touch", 1, 1, "", ""],
];
const EDIT_COLUMNS = [
	["edits", "Edit calls", 1, 1, "", ""],
	["anchor", "Anchor", 2, 1, "", ""],
	["text", "Text", 2, 1, "", ""],
	["arguments", "Arguments", 2, 1, "", ""],
	["other", "Other", 2, 1, "", ""],
	["callsPerLandedEdit", "Calls per landed edit", 1, 1, "", ""],
	["readsBeforeEdit", "Reads before edit", 1, 1, "", ""],
];
const PLACE_COLUMNS = [
	["cost", "Cost", 4, 1, "$", ""],
	["promptTokens", "Prompt tokens", 0, 1, "", ""],
	["reads", "Read calls", 1, 1, "", ""],
	["edits", "Edit calls", 1, 1, "", ""],
	["refused", "Refused edits", 2, 1, "", ""],
	["staleEdits", "Stale-view edits", 2, 1, "", ""],
	["staleRefused", "Stale refused", 2, 1, "", ""],
	["staleNamed", "Stale named", 2, 1, "", ""],
];

/** A row per model, arm and place in a long session, each model and arm's first row holding all its places. */
function rowsByPlace(results) {
	const fixes = results.filter((run) => run.place);
	const places = [...new Set(fixes.map((run) => run.place))].sort((a, b) => a - b);
	const rows = places.flatMap((place) => summarizeRuns(fixes.filter((run) => run.place === place)).map((row) => ({ ...row, place })));
	return summarizeRuns(fixes).flatMap((all) => [{ ...all, place: "all" }, ...rows.filter((row) => row.model === all.model && row.arm === all.arm)]);
}

/** A table row per task and model, in the order of `rows`, each cell an arm's passes over its runs. */
function passesPerTask(rows, results) {
	const arms = [...new Set(rows.map((row) => row.arm))].sort((a, b) => armIndex(a) - armIndex(b));
	const groups = [...new Map(rows.map((row) => [`${row.set}|${row.model}`, row])).values()];
	return [
		`| Set | Model | Task | ${arms.join(" | ")} |`,
		`|---|---|---|${arms.map(() => "---").join("|")}|`,
		...groups.flatMap(({ set, model }) => {
			const inGroup = results.filter((run) => run.set === set && run.model === model);
			return [...new Set(inGroup.map((run) => run.task))].sort().map((task) => {
				const cells = arms.map((arm) => {
					const runs = inGroup.filter((run) => run.task === task && run.arm === arm);
					return runs.length ? `${runs.filter((run) => run.pass).length}/${runs.length}` : "-";
				});
				return `| ${set} | ${model} | ${task} | ${cells.join(" | ")} |`;
			});
		}),
	];
}

export function formatSummary({ rows, results, meta }) {
	const cell = ({ mean: value, spread }, digits, scale, prefix, suffix) => (value === null
		? "-"
		: `${prefix}${(value * scale).toFixed(digits)}${suffix}${spread === null ? "" : ` Δ${(spread * scale).toFixed(digits)}`}`);
	const cells = (row, columns) => columns.map(([metric, , ...format]) => cell(row.metrics[metric], ...format)).join(" | ");
	const headers = (columns) => columns.map(([, header]) => header).join(" | ");
	const failed = results.filter((run) => !run.pass);
	const byPlace = rowsByPlace(results);
	return [
		`# Tool arms A/B — ${meta.models.join(", ")}`,
		"",
		`Pi ${meta.hostVersion} on ${meta.startedAt.slice(0, 10)}; arms ${meta.arms.join(", ")}; ${meta.repeat} repeat(s); spent $${meta.spent.toFixed(4)} of $${meta.maxCost}${meta.skipped ? `; ${meta.skipped} runs skipped at the cap` : ""}.`,
		"Each cell is the mean per run; Δ is the spread, the largest minus the smallest per-repeat mean. Wall time runs from Pi's launch to its exit. In `long-session` a run is one fix, and its wall time runs from its prompt to the end of its answer. Errors include rejected calls; calls before touch counts runs that edited.",
		"",
		`| Set | Model | Arm | Pass | ${headers(COLUMNS)} |`,
		`|---|---|---|---|${COLUMNS.map(() => "---").join("|")}|`,
		...rows.map((row) => `| ${row.set} | ${row.model} | ${row.arm} | ${row.passed}/${row.runs} | ${cells(row, COLUMNS)} |`),
		"",
		"## Edit failures",
		"",
		"Calls of the `edit` tool, Pi's or Hashline's, and those refused by why: a stale or unknown anchor, old text not found or not unique, rejected arguments, or any other error. Calls per landed edit counts runs with one that landed; reads before edit, the `read` calls of a file before its first edit, averaged over the run's edited files, runs with an `edit` call.",
		"",
		`| Set | Model | Arm | ${headers(EDIT_COLUMNS)} |`,
		`|---|---|---|${EDIT_COLUMNS.map(() => "---").join("|")}|`,
		...rows.map((row) => `| ${row.set} | ${row.model} | ${row.arm} | ${cells(row, EDIT_COLUMNS)} |`),
		"",
		...(byPlace.length ? [
			"## By place in the session",
			"",
			"Long sessions by a fix's place, both sessions together, each cell the mean per fix. Prompt tokens are the size of the fix's first model request. A stale-view edit is an `edit` call of a file that a move between fixes changed after the session last read, edited or wrote it with those tools; stale refused are those refused, and stale named those whose file another call, such as a grep or bash, had named since the move, so the model may have seen it as it now is.",
			"",
			`| Model | Arm | Place | Pass | ${headers(PLACE_COLUMNS)} |`,
			`|---|---|---|---|${PLACE_COLUMNS.map(() => "---").join("|")}|`,
			...byPlace.map((row) => `| ${row.model} | ${row.arm} | ${row.place} | ${row.passed}/${row.runs} | ${cells(row, PLACE_COLUMNS)} |`),
			"",
		] : []),
		"## Passes per task",
		"",
		...passesPerTask(rows, results),
		"",
		`## Failed runs (${failed.length})`,
		"",
		...failed.map((run) => `- ${run.set} ${run.model} ${run.arm} \`${run.task}#${run.attempt}\`: ${run.failure}${run.diffs[0] ? ` — ${run.diffs[0]}` : ""}`),
	].join("\n") + "\n";
}

// ─── Running ────────────────────────────────────────────────────────────────

/** What an extension arm loads, and the harness that scores it; other paths, such as docs or an --out inside the repo, may change. */
const TREATMENT_PATHS = ["index.ts", "src", "prompts", "scripts", "package.json", "package-lock.json"];

const shortHash = (data) => createHash("sha256").update(data).digest("hex").slice(0, 16);

/** A hash of a checkout's uncommitted changes under `paths`, untracked files' contents among them, null when it has none. */
export function treeChanges(repo, paths = TREATMENT_PATHS) {
	const git = (...args) => execFileSync("git", ["-C", repo, ...args, "--", ...paths], { encoding: "utf8" });
	const untracked = git("ls-files", "-z", "--others", "--exclude-standard").split("\0").filter(Boolean);
	const contents = untracked.length ? execFileSync("git", ["-C", repo, "hash-object", "--", ...untracked], { encoding: "utf8" }) : "";
	// The untracked names too: status gives a new folder's name, not its files'.
	const changes = git("status", "--porcelain") + git("diff", "HEAD", "--binary") + untracked.join("\0") + contents;
	return changes ? shortHash(changes) : null;
}

/**
 * A provider extension as run.json names it: its commit and a hash of its folder's uncommitted changes, or, when git
 * doesn't track it, a null commit and a hash of the file, or of a folder's files outside node_modules.
 * shortcut: what an untracked file imports goes unseen; pass its folder if one that imports any is used.
 */
function providerSource(path) {
	const dir = dirname(path);
	const git = (...args) => execFileSync("git", ["-C", dir, ...args], { stdio: ["ignore", "pipe", "ignore"], encoding: "utf8" }).trim();
	try {
		git("ls-files", "--error-unmatch", "--", basename(path));
	} catch {
		const files = statSync(path).isDirectory()
			? readdirSync(path, { recursive: true }).filter((name) => !name.split(sep).includes("node_modules")).sort().map((name) => join(path, name)).filter((file) => statSync(file).isFile())
			: [path];
		return { path, commit: null, changes: shortHash(files.map((file) => `${file} ${shortHash(readFileSync(file))}`).join("\n")) };
	}
	return { path, commit: git("rev-parse", "HEAD"), changes: treeChanges(dir, ["."]) };
}

/** Where a host's version is installed when the selected one sits inside the checkout. */
const HOST_CACHE = join(homedir(), ".cache/pi-hashline-readmap/bench-hosts");
/** The whole Pi graph, pinned to one version, by AGENTS.md's "Host compatibility". */
const PI_PACKAGES = ["pi-coding-agent", "pi-agent-core", "pi-ai", "pi-tui", "pi-mcp", "pi-codemode", "pi-schema", "pi-telemetry"];

const isInside = (path, dir) => {
	const rel = relative(realpathSync(dir), realpathSync(path));
	return !isAbsolute(rel) && rel !== ".." && !rel.startsWith(`..${sep}`);
};

function installHost(version, prefix) {
	execFileSync("npm", ["install", "--prefix", prefix, "--no-save", "--package-lock=false", "--no-audit", "--no-fund", ...PI_PACKAGES.map((name) => `@earendil-works/${name}@${version}`)], { stdio: ["ignore", "ignore", "inherit"] });
}

/**
 * The selected host, run from outside `repo`: the system prompt names the host's docs, which would
 * lead a model into the checkout. A host inside it is replaced by its version installed under `cacheDir`.
 */
export function benchHost({ host, version }, repo, { cacheDir = HOST_CACHE, install = installHost } = {}) {
	if (isInside(host, repo)) {
		mkdirSync(cacheDir, { recursive: true });
		if (isInside(cacheDir, repo)) throw new Error(`The host ${host} and its install directory ${cacheDir} are both inside the checkout ${repo}, which a run would reach through the system prompt`);
		const prefix = join(cacheDir, version);
		host = join(prefix, "node_modules/@earendil-works/pi-coding-agent");
		if (!existsSync(join(host, "package.json"))) {
			// Install beside it, then rename, so an interrupted install is never taken for a whole one.
			const staging = mkdtempSync(`${prefix}-`);
			try {
				install(version, staging);
				renameSync(staging, prefix);
			} finally {
				rmSync(staging, { recursive: true, force: true });
			}
		}
	}
	if (isInside(host, repo)) throw new Error(`The host ${host} is inside the checkout ${repo}, which a run would reach through the system prompt`);
	const manifest = JSON.parse(readFileSync(join(host, "package.json"), "utf8"));
	if (manifest.version !== version) throw new Error(`${host} holds Pi ${manifest.version}, not the selected ${version}`);
	return { host, version, cli: join(host, manifest.bin.pi) };
}

/**
 * The tree of everything in `repo` that git tracks or would add, outside `exclude`: what a run must leave as it found it.
 * shortcut: ignored paths (node_modules, tmp, dist) go unseen; hash them too if a run is found writing there.
 */
export function checkoutTree(repo, exclude = []) {
	const scratch = mkdtempSync(join(tmpdir(), "tool-ab-index-"));
	try {
		const git = (...args) => execFileSync("git", ["-C", repo, ...args], { env: { ...process.env, GIT_INDEX_FILE: join(scratch, "index") }, encoding: "utf8" });
		const ignored = (path) => {
			try {
				git("check-ignore", "-q", path);
				return true;
			} catch {
				return false;
			}
		};
		// git refuses a pathspec naming an ignored path, which the default --out under tmp/ is.
		const excluded = exclude.filter((path) => existsSync(path) && isInside(path, repo) && !ignored(path)).map((path) => `:(exclude)${relative(realpathSync(repo), realpathSync(path))}`);
		git("add", "-A", "--", ".", ...excluded);
		return git("write-tree").trim();
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
}

/**
 * `run` for each job, each of its results passed to `record`, and their cost in all returned. A run after which the
 * checkout's tree differs from before the first has every result recorded failed, as `answer-reached` if it was that,
 * and the worker throws, so `runJobs` launches nothing more.
 */
export function guardedWorker(run, record, { repo, exclude }) {
	const before = checkoutTree(repo, exclude);
	return async (job) => {
		const results = await run(job);
		const escaped = checkoutTree(repo, exclude) !== before;
		for (const result of results) {
			const failure = result.failure === "answer-reached" ? result.failure : "checkout-changed";
			record(escaped ? { ...result, pass: false, failure } : result);
		}
		if (escaped) throw new Error(`The checkout ${repo} changed during a run, so no more runs were launched: revert the change, then --resume`);
		return { cost: totalCost(results) };
	};
}

const totalCost = (results) => results.reduce((sum, { cost }) => sum + cost, 0);

/** Ends every prompt: runs side by side that write the same /tmp names read each other's files. */
const SCRATCH_PROMPT = "Keep any scratch files in `$TMPDIR`, which is yours alone. Other work on this machine shares `/tmp`.";

const isSystemMessage = (line) => {
	try {
		const { type, message } = JSON.parse(line);
		return type === "message_end" && message.role === "system";
	} catch {
		return false;
	}
};

/**
 * A job's results: one, or a long session's one per fix.
 * shortcut: a harness killed inside a session has recorded none of its fixes, so --resume runs it again and its cost
 * goes uncounted; add up its traces, written as each fix ends, if a run near its cap is cut so.
 */
async function runOne({ task, arm, model, attempt }, opts, host) {
	const workspace = mkdtempSync(join(tmpdir(), "tool-ab-"));
	const scratch = mkdtempSync(join(tmpdir(), "tool-ab-tmp-"));
	const traces = join(opts.out, "traces", model.replace(/[^\w.-]+/g, "_"), arm.name);
	const name = `${task.id}#${attempt}`;
	const timeoutMs = opts.timeout * 1000;
	const options = {
		cwd: workspace,
		model,
		thinking: opts.thinking,
		extensions: [...providerExtensions(model, opts.providerExtensions), ...arm.builtins.map((builtin) => `builtin:${builtin}`), ...(arm.extension ? [join(REPO, "index.ts")] : [])],
		excludeTools: arm.exclude,
		tools: arm.tools,
		// Empty unless the arm names it, so a PI_HASHLINE_BUILTIN where the harness runs changes no arm.
		env: { PI_HASHLINE_BUILTIN: "", ...arm.env, TMPDIR: scratch },
		cli: host.cli,
	};
	let answer = null;
	const judge = async (step, proc, trace, verify = step.verify) => {
		mkdirSync(dirname(trace), { recursive: true });
		writeFileSync(trace, proc.stdout + (proc.stderr ? `\n${JSON.stringify({ type: "stderr", text: proc.stderr })}\n` : ""));
		// A check the workspace breaks is a failed run: thrown on, the run's cost would go unrecorded and the batch stop.
		const diffs = await verify(workspace, CHECK_TIMEOUT_MS).catch((error) => [`check threw: ${error.message}`.slice(0, 300)]);
		const score = scoreRun(proc.stdout);
		const wrongModel = score.models.some((m) => m !== model);
		// Once a session has seen an answer, its later fixes may use it too.
		answer ??= answerCall(proc.stdout);
		const failure = answer ? "answer-reached"
			: proc.timedOut ? "timeout"
			: wrongModel ? `model-mismatch ${score.models.join(",")}`
			: score.errors.length ? `provider-error: ${score.errors[0]}`.slice(0, 300)
			: proc.code !== 0 ? `exit ${proc.code}: ${proc.stderr.trim().split("\n").at(-1) ?? ""}`.slice(0, 300)
			: diffs.length ? (task.set === "edit" ? "mismatch" : "check") : null;
		return { set: task.set, task: step.id, arm: arm.name, model, attempt, pass: failure === null, failure, diffs: answer ? [answer] : diffs.slice(0, 5), durationMs: proc.durationMs, ...score };
	};
	const runSession = async () => {
		const results = [];
		let pi;
		// Why the session can go no further; its later fixes are recorded failed, with no workspace or tests of their own.
		let stopped = null;
		// What a fix's own events leave out: the folder, which RPC mode doesn't say, and the tools declared to an earlier fix.
		let context = `${JSON.stringify({ type: "session", cwd: realpathSync(workspace) })}\n`;
		// The files as the model left them after the last fix, by their hashes, and each fix's events so far.
		let left = null;
		const streams = [];
		const record = async (fix, proc, trace, verify) => {
			streams.push(proc.stdout);
			const result = await judge(fix, proc, trace, verify);
			results.push({ ...result, session: task.id, place: streams.length });
		};
		try {
			for (const [i, fix] of task.fixes.entries()) {
				let moved = "";
				try {
					if (!stopped) {
						await fix.prepare(workspace);
						if (left) moved = `${JSON.stringify({ type: "workspace_moved", changed: changedFiles(left, fileHashes(workspace)) })}\n`;
					}
				} catch (error) {
					// What the model left can break a move, such as a locked git index; the fixes before it still count.
					if (i === 0) throw error;
					stopped = `the move to ${fix.id} failed: ${error.message.split("\n")[0]}`;
				}
				const trace = join(traces, name, `${i + 1}-${fix.id}.jsonl`);
				if (stopped) {
					const unasked = { code: null, stdout: context, stderr: stopped, timedOut: false, durationMs: 0 };
					await record(fix, unasked, trace, async () => []);
					continue;
				}
				pi ??= startPi(options);
				const proc = await pi.ask(`${fix.prompt}\n\n${SCRATCH_PROMPT}`, timeoutMs);
				if (pi.ended()) stopped = `Pi ended in ${fix.id}`;
				// Before the fix's hidden tests arrive, which are the harness's and no move.
				left = fileHashes(workspace);
				await record(fix, { ...proc, stdout: context + moved + proc.stdout }, trace);
				context += proc.stdout.split("\n").filter(isSystemMessage).map((line) => `${line}\n`).join("");
			}
		} finally {
			await pi?.close();
		}
		const staleEdits = scoreStaleEdits(streams);
		return results.map((result, i) => ({ ...result, staleEdits: staleEdits[i] }));
	};
	let keepScratch = false;
	try {
		let results;
		if (task.fixes) results = await runSession();
		else {
			await task.prepare(workspace);
			const proc = await runPi({ ...options, prompt: `${task.prompt}\n\n${SCRATCH_PROMPT}`, timeoutMs });
			results = [await judge(task, proc, join(traces, `${name}.jsonl`))];
		}
		// Pi saves each output it cuts in TMPDIR and the trace names that file; folders there are test suites' own.
		const keptDir = join(traces, `${name}.files`);
		try {
			const left = readdirSync(scratch, { withFileTypes: true }).filter((entry) => entry.isFile());
			if (left.length) mkdirSync(keptDir, { recursive: true });
			for (const { name: file } of left) copyFileSync(join(scratch, file), join(keptDir, file));
		} catch (error) {
			// The run still counts, and its cost must be recorded.
			keepScratch = true;
			console.error(`Files not copied to ${keptDir}, left in ${scratch}: ${error.message}`);
		}
		return results;
	} finally {
		rmSync(workspace, { recursive: true, force: true });
		if (!keepScratch) rmSync(scratch, { recursive: true, force: true });
	}
}

function parseArgs(argv) {
	const opts = {
		arms: ARMS.map((arm) => arm.name),
		repeat: 2,
		concurrency: 2,
		timeout: 300,
		thinking: "off",
		providerExtensions: [],
		benchDir: resolve(REPO, "tmp/explicit-edit-benchmark"),
	};
	const list = (text) => text.split(",").map((s) => s.trim()).filter(Boolean);
	for (let i = 0; i < argv.length; i++) {
		const flag = argv[i];
		const value = () => {
			const next = argv[++i];
			if (next === undefined) throw new Error(`Missing value for ${flag}`);
			return next;
		};
		switch (flag) {
			case "--models": opts.models = list(value()); break;
			case "--max-cost": opts.maxCost = Number(value()); break;
			case "--arms": opts.arms = list(value()); break;
			case "--tasks": opts.tasks = list(value()); break;
			case "--repeat": opts.repeat = Number(value()); break;
			case "--concurrency": opts.concurrency = Number(value()); break;
			case "--timeout": opts.timeout = Number(value()); break;
			case "--thinking": opts.thinking = value(); break;
			case "--out": opts.out = resolve(value()); break;
			case "--resume": opts.resume = true; break;
			case "--provider-extension": opts.providerExtensions.push(resolve(value())); break;
			case "--bench-dir": opts.benchDir = resolve(value()); break;
			case "--list": opts.list = true; break;
			case "--help": case "-h":
				console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0]);
				process.exit(0);
			default: throw new Error(`Unknown option: ${flag}`);
		}
	}
	for (const name of opts.arms) if (!ARMS.some((arm) => arm.name === name)) throw new Error(`Unknown arm: ${name} (use ${ARMS.map((arm) => arm.name).join(", ")})`);
	if (!opts.list) {
		if (!opts.models?.length) throw new Error("--models is required (e.g. openai-codex/gpt-6-luna)");
		if (!(opts.maxCost > 0)) throw new Error("--max-cost is required: a positive spending cap in dollars");
	}
	for (const key of ["repeat", "concurrency", "timeout"]) if (!(Number.isInteger(opts[key]) && opts[key] > 0)) throw new Error(`--${key} needs a positive integer`);
	opts.out ??= resolve(REPO, "tmp/bench-results", `tool-ab-${new Date().toISOString().replace(/[:.]/g, "-")}`);
	return opts;
}

async function main(argv) {
	const opts = parseArgs(argv);
	const { tasks, benchCommit } = await selectTasks(opts);
	if (opts.list) {
		for (const task of tasks) console.log(`${task.set}\t${task.id}`);
		return;
	}
	const host = benchHost(selectCompatHost(), REPO);
	const arms = ARMS.filter((arm) => opts.arms.includes(arm.name));
	const extension = { entry: join(REPO, "index.ts"), commit: execFileSync("git", ["-C", REPO, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(), changes: treeChanges(REPO) };
	// What a run repeats: a resume that changed any of these would compare different treatments as one arm.
	const providers = [...new Set(opts.models.flatMap((model) => providerExtensions(model, opts.providerExtensions)))].map(providerSource);
	const treatment = { host: { version: host.version, cli: host.cli }, extension, providerExtensions: providers, snapshot: SNAPSHOT, thinking: opts.thinking, timeout: opts.timeout };
	mkdirSync(opts.out, { recursive: true });
	const resultsPath = join(opts.out, "results.jsonl");
	const runPath = join(opts.out, "run.json");
	if (!opts.resume && existsSync(resultsPath)) throw new Error(`${opts.out} already holds results: pass --resume to continue that run, or choose another --out`);
	const before = opts.resume && existsSync(runPath) ? JSON.parse(readFileSync(runPath, "utf8")) : null;
	if (before) {
		const changed = Object.keys(treatment).filter((field) => !isDeepStrictEqual(before[field], treatment[field]));
		if (before.benchCommit && benchCommit && before.benchCommit !== benchCommit) changed.push("benchCommit");
		if (changed.length) throw new Error(`--resume: ${changed.join(", ")} changed since ${runPath} was written, so new runs would not repeat the old ones`);
	}
	const previous = opts.resume && existsSync(resultsPath)
		? readFileSync(resultsPath, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line))
		: [];
	const results = [...previous];
	// A job's results share its key, a session's by the session.
	const key = (run) => `${run.model}|${run.arm}|${run.session ?? run.task}|${run.attempt}`;
	const done = Map.groupBy(previous, key);
	for (const [name, runs] of done) {
		const session = LONG_SESSIONS.find(({ id }) => id === runs[0].session);
		if (!session || isDeepStrictEqual(runs.map(({ task }) => task), session.fixes.map(({ id }) => id))) continue;
		throw new Error(`--resume: ${resultsPath} doesn't hold each fix of ${name} once, in order: ${runs.length} lines for ${session.fixes.length} fixes. Delete its lines to run it again, taking the $${totalCost(runs).toFixed(4)} they cost off --max-cost`);
	}
	const jobs = planJobs({ tasks, arms, models: opts.models, repeat: opts.repeat })
		.filter((job) => !done.has(key({ model: job.model, arm: job.arm.name, task: job.task.id, attempt: job.attempt })));
	const run = {
		...opts,
		...treatment,
		benchCommit: benchCommit ?? before?.benchCommit ?? null,
		armDefinitions: arms,
		taskIds: tasks.map((task) => task.id),
		startedAt: before?.startedAt ?? new Date().toISOString(),
	};
	const writeRun = (extra) => writeFileSync(runPath, JSON.stringify({ ...run, ...extra }, null, 2));
	const spentBefore = totalCost(previous);
	writeRun({ spent: spentBefore });
	console.error(`${jobs.length} runs: ${tasks.length} tasks × ${opts.models.length} models × ${arms.length} arms × ${opts.repeat}, Pi ${host.version}, cap $${opts.maxCost} → ${opts.out}`);
	let finished = 0;
	const expected = jobs.reduce((sum, { task }) => sum + (task.fixes?.length ?? 1), 0);
	const outcome = await runJobs(jobs, {
		concurrency: opts.concurrency,
		maxCost: opts.maxCost,
		spent: spentBefore,
		maxRunCost: previous.length ? Math.max(...[...done.values()].map(totalCost)) : null,
	}, guardedWorker((job) => runOne(job, opts, host), (result) => {
		results.push(result);
		appendFileSync(resultsPath, JSON.stringify(result) + "\n");
		const place = result.session ? `${result.session}/${result.place} ` : "";
		const label = `${place}${result.task}#${result.attempt}`;
		const tools = Object.entries(result.toolCalls).map(([k, v]) => `${k}×${v}`).join(" ");
		console.error(`[${++finished}/${expected}] ${result.pass ? "PASS" : "FAIL"} ${result.model} ${result.arm.padEnd(15)} ${label.padEnd(40)} $${result.cost.toFixed(4)} ${(result.durationMs / 1000).toFixed(0).padStart(4)}s ${tools}${result.pass ? "" : `  ${result.failure}${result.diffs[0] ? ` — ${result.diffs[0]}` : ""}`}`);
	}, { repo: REPO, exclude: [opts.out] }));
	writeRun({ spent: outcome.spent, skipped: outcome.skipped, finishedAt: new Date().toISOString() });
	const markdown = formatSummary({
		rows: summarizeRuns(results),
		results,
		meta: { models: opts.models, arms: arms.map((arm) => arm.name), repeat: opts.repeat, hostVersion: host.version, spent: outcome.spent, maxCost: opts.maxCost, skipped: outcome.skipped, startedAt: run.startedAt },
	});
	writeFileSync(join(opts.out, "summary.md"), markdown);
	console.log(markdown);
}

// Node resolves symlinks in the module URL, so compare the script's real path.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
	main(process.argv.slice(2)).catch((error) => {
		console.error(error instanceof Error ? error.stack ?? error.message : error);
		process.exit(1);
	});
}
