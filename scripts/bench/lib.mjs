/** Helpers shared by the scripts/bench harnesses: run headless Pi, summarize its event stream, run jobs in a pool. */
import { spawn } from "node:child_process";

/** `cli`, a Pi CLI script run with this Node, pins the host; without it the global `pi` runs. `env` is set over this process's. */
function spawnPi({ cwd, model, thinking, extensions, cli, excludeTools = [], tools = [], env = {} }, mode, prompt, stdin) {
	const args = [
		...mode, "--no-session",
		"--no-extensions", "--no-skills", "--no-prompt-templates", "--no-context-files", "--no-themes", "--offline",
		...extensions.flatMap((path) => ["-e", path]),
		...(excludeTools.length ? ["--exclude-tools", excludeTools.join(",")] : []),
		...(tools.length ? ["--tools", tools.join(",")] : []),
		"--model", model, "--thinking", thinking,
		...prompt,
	];
	const [command, commandArgs] = cli ? [process.execPath, [cli, ...args]] : ["pi", args];
	const child = spawn(command, commandArgs, { cwd, env: { ...process.env, ...env, PI_OFFLINE: "1" }, detached: true, stdio: [stdin, "pipe", "pipe"] });
	// Decoded as a stream, so a character cut between two chunks stays whole.
	child.stdout.setEncoding("utf8");
	child.stderr.setEncoding("utf8");
	return child;
}

/**
 * Kill Pi and its process group.
 * shortcut: a bash command it was running has a group of its own and lives on; kill Pi's descendants if one is found
 * slowing the runs after it. No result hangs on it: a killed Pi's run has failed, and so has the rest of its session.
 */
const killPi = (child) => {
	try { process.kill(-child.pid, "SIGKILL"); } catch {}
};

export function runPi({ prompt, timeoutMs, ...options }) {
	return new Promise((resolvePromise) => {
		const started = Date.now();
		// stdin must be closed: headless Pi otherwise waits for piped input.
		const child = spawnPi(options, ["-p", "--mode", "json"], ["--", prompt], "ignore");
		let stdout = "";
		let stderr = "";
		let timedOut = false;
		child.stdout.on("data", (d) => (stdout += d));
		child.stderr.on("data", (d) => (stderr += d));
		const timer = setTimeout(() => {
			timedOut = true;
			killPi(child);
		}, timeoutMs);
		child.on("close", (code) => {
			clearTimeout(timer);
			resolvePromise({ code, stdout, stderr, timedOut, durationMs: Date.now() - started });
		});
	});
}

/** How long Pi has to stop, once told to, before it is killed. */
const STOP_MS = 30_000;

/**
 * Keep one Pi open in RPC mode, so prompt after prompt goes to the same session. `ask` answers as `runPi` does,
 * with the events since the answer before it, up to Pi's `agent_settled`. An answer past its time is aborted, and the
 * session goes on; a Pi that has ended answers every later prompt at once. One `ask` at a time.
 */
export function startPi(options) {
	const child = spawnPi(options, ["--mode", "rpc"], [], "pipe");
	let stdout = "";
	let stderr = "";
	let partial = "";
	let exit = null;
	let finish = () => {};
	const send = (command) => child.stdin.write(`${JSON.stringify(command)}\n`);
	// A write to a Pi that is gone fails here; its close says so.
	child.stdin.on("error", () => {});
	child.stderr.on("data", (d) => (stderr += d));
	child.stdout.on("data", (d) => {
		const lines = (partial + d).split("\n");
		partial = lines.pop();
		for (const line of lines) {
			stdout += `${line}\n`;
			let event;
			try { event = JSON.parse(line); } catch { continue; }
			if (event.type === "agent_settled") finish(0);
			else if (event.type === "response" && event.command === "prompt" && event.data?.disposition !== "started") {
				stderr += `Pi did not start on the prompt: ${event.error ?? event.data?.disposition}\n`;
				finish(null);
			}
		}
	});
	const closed = new Promise((done) => {
		child.on("close", (code) => {
			stdout += partial;
			// An exit is no answer, so never 0.
			exit = { code: code || null };
			finish(exit.code);
			done();
		});
	});
	return {
		ended: () => exit !== null,
		ask: (prompt, timeoutMs, stopMs = STOP_MS) => new Promise((resolvePromise) => {
			const started = Date.now();
			let timedOut = false;
			let timer;
			finish = (code) => {
				clearTimeout(timer);
				finish = () => {};
				resolvePromise({ code, stdout, stderr, timedOut, durationMs: Date.now() - started });
				stdout = "";
				stderr = "";
			};
			if (exit) return finish(exit.code);
			timer = setTimeout(() => {
				timedOut = true;
				send({ type: "abort" });
				timer = setTimeout(() => killPi(child), stopMs);
			}, timeoutMs);
			send({ type: "prompt", message: prompt });
		}),
		close: async () => {
			child.stdin.end();
			const timer = setTimeout(() => killPi(child), STOP_MS);
			await closed;
			clearTimeout(timer);
		},
	};
}

export function summarizeEvents(stdout) {
	const summary = { toolCalls: {}, toolErrors: 0, turns: 0, tokens: 0, inputTokens: 0, promptTokens: null, cost: 0, models: new Set(), errors: [] };
	for (const line of stdout.split("\n")) {
		if (!line.trim()) continue;
		let event;
		try { event = JSON.parse(line); } catch { continue; }
		if (event.type === "tool_execution_start") summary.toolCalls[event.toolName] = (summary.toolCalls[event.toolName] ?? 0) + 1;
		else if (event.type === "tool_execution_end" && event.isError) summary.toolErrors++;
		else if (event.type === "turn_end") summary.turns++;
		else if (event.type === "message_end" && event.message?.role === "assistant") {
			const m = event.message;
			summary.tokens += m.usage?.totalTokens ?? 0;
			const input = (m.usage?.input ?? 0) + (m.usage?.cacheRead ?? 0) + (m.usage?.cacheWrite ?? 0);
			summary.inputTokens += input;
			// A request that failed may report no tokens.
			summary.promptTokens ??= input || null;
			summary.cost += m.usage?.cost?.total ?? 0;
			if (m.provider && m.model) summary.models.add(`${m.provider}/${m.model}`);
			if (m.stopReason === "error" || m.errorMessage) summary.errors.push(m.errorMessage ?? "error");
		}
	}
	return { ...summary, models: [...summary.models] };
}

export async function pool(items, limit, worker) {
	let index = 0;
	const runners = Array.from({ length: Math.max(1, limit) }, async () => {
		while (index < items.length) {
			const item = items[index++];
			await worker(item);
		}
	});
	await Promise.all(runners);
}
