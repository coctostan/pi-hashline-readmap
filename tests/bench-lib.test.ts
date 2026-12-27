import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runPi, startPi, summarizeEvents } from "../scripts/bench/lib.mjs";

// A real `pi --mode json` stream (Pi 1.5.0, openai-codex/gpt-6-luna, Explicit Edit task unique-1000-plain),
// with message_update events dropped and long strings and arrays trimmed.
const trace = readFileSync(new URL("./fixtures/bench/explicit-edit-trace.jsonl", import.meta.url), "utf8");

const line = (event: unknown) => JSON.stringify(event);

describe("summarizeEvents", () => {
	it("summarizes a real Pi event stream as the explicit-edit run recorded it", () => {
		const summary = summarizeEvents(trace);
		expect(summary).toEqual({
			toolCalls: { read: 1, grep: 1, edit: 1 },
			toolErrors: 0,
			turns: 4,
			tokens: 24704,
			inputTokens: 24552,
			promptTokens: 2936,
			cost: expect.closeTo(0.00127552, 10),
			models: ["openai-codex/gpt-6-luna"],
			errors: [],
		});
	});

	it("counts tool errors and provider errors, and skips blank and non-JSON lines", () => {
		const stream = [
			"",
			"not json",
			line({ type: "tool_execution_start", toolName: "bash" }),
			line({ type: "tool_execution_end", toolName: "bash", isError: true }),
			line({ type: "message_end", message: { role: "user", usage: { totalTokens: 99 } } }),
			line({ type: "message_end", message: { role: "assistant", provider: "p", model: "m", stopReason: "error", errorMessage: "rate limited", usage: { totalTokens: 10, cost: { total: 0.5 } } } }),
			line({ type: "message_end", message: { role: "assistant", provider: "p", model: "m", stopReason: "error" } }),
			line({ type: "turn_end" }),
		].join("\n");
		expect(summarizeEvents(stream)).toEqual({
			toolCalls: { bash: 1 },
			toolErrors: 1,
			turns: 1,
			tokens: 10,
			inputTokens: 0,
			promptTokens: null,
			cost: 0.5,
			models: ["p/m"],
			errors: ["rate limited", "error"],
		});
	});
});

describe("runPi", () => {
	it("runs a given CLI script with this Node, excluding the given tools", async () => {
		const dir = mkdtempSync(join(tmpdir(), "bench-lib-"));
		try {
			const cli = join(dir, "cli.mjs");
			writeFileSync(cli, "console.log(JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd() }));\n");
			const proc = await runPi({ cwd: dir, prompt: "go", model: "p/m", thinking: "off", extensions: ["/x.ts"], timeoutMs: 10_000, cli, excludeTools: ["ls", "find"] });
			const { argv } = JSON.parse(proc.stdout);
			expect(proc.code).toBe(0);
			expect(argv.slice(argv.indexOf("-e"))).toEqual(["-e", "/x.ts", "--exclude-tools", "ls,find", "--model", "p/m", "--thinking", "off", "--", "go"]);
			const bare = await runPi({ cwd: dir, prompt: "go", model: "p/m", thinking: "off", extensions: [], timeoutMs: 10_000, cli });
			expect(JSON.parse(bare.stdout).argv).not.toContain("--exclude-tools");
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("adds the given tools to the defaults, and sets the given environment over this one", async () => {
		const dir = mkdtempSync(join(tmpdir(), "bench-lib-"));
		try {
			const cli = join(dir, "cli.mjs");
			writeFileSync(cli, "console.log(JSON.stringify({ argv: process.argv.slice(2), builtin: process.env.PI_HASHLINE_BUILTIN ?? null, path: process.env.PATH ?? null }));\n");
			const proc = await runPi({ cwd: dir, prompt: "go", model: "p/m", thinking: "off", extensions: [], timeoutMs: 10_000, cli, tools: ["+ls", "+find"], env: { PI_HASHLINE_BUILTIN: "edit,write" } });
			const seen = JSON.parse(proc.stdout);
			expect(seen.argv.slice(seen.argv.indexOf("--tools"), seen.argv.indexOf("--tools") + 2)).toEqual(["--tools", "+ls,+find"]);
			expect(seen.builtin).toBe("edit,write");
			expect(seen.path).toBe(process.env.PATH);
			const bare = await runPi({ cwd: dir, prompt: "go", model: "p/m", thinking: "off", extensions: [], timeoutMs: 10_000, cli });
			expect(JSON.parse(bare.stdout).argv).not.toContain("--tools");
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});

describe("startPi", () => {
	/** A stand-in for `pi --mode rpc`: what it does with each prompt is in `answer`, which has `say(event)` and the prompt. */
	const withPi = async (answer: string, use: (pi: ReturnType<typeof startPi>, dir: string) => Promise<void>) => {
		const dir = mkdtempSync(join(tmpdir(), "bench-lib-"));
		const cli = join(dir, "cli.mjs");
		writeFileSync(cli, `
import { appendFileSync } from "node:fs";
const log = (text) => appendFileSync("log", text + "\\n");
const say = (event) => process.stdout.write(JSON.stringify(event) + "\\n");
let prompts = 0;
let input = "";
process.stdin.on("data", (chunk) => {
	input += chunk;
	const lines = input.split("\\n");
	input = lines.pop();
	for (const { type, message } of lines.map((line) => JSON.parse(line))) {
		log(type);
		if (type === "prompt") prompts++;
		(${answer})({ type, message });
	}
});
process.stdin.on("end", () => log("end"));
log(JSON.stringify(process.argv.slice(2)));
`);
		const pi = startPi({ cwd: dir, model: "p/m", thinking: "off", extensions: ["/x.ts"], cli, excludeTools: ["ls"], tools: ["+codemode"] });
		try {
			await use(pi, dir);
		} finally {
			await pi.close();
			rmSync(dir, { recursive: true, force: true });
		}
	};
	const started = 'say({ type: "response", command: "prompt", success: true, data: { disposition: "started" } });';
	const events = (stdout: string) => stdout.split("\n").filter(Boolean).map((text) => JSON.parse(text)).filter((event) => event.type !== "response");

	it("sends one process prompt after prompt, each answer holding its own events up to its end", async () => {
		// The settled event's name in a message ends nothing, nor do the line separators JSON leaves bare.
		await withPi(`({ message }) => { ${started} say({ type: "message_end", text: message + " \u2028 {\\"type\\":\\"agent_settled\\"}", pid: process.pid }); setTimeout(() => say({ type: "agent_settled" }), 50); }`, async (pi, dir) => {
			const [one, two] = [await pi.ask("one\nline", 10_000), await pi.ask("two", 10_000)];
			expect(one).toMatchObject({ code: 0, timedOut: false, stderr: "" });
			expect(one.durationMs).toBeGreaterThanOrEqual(50);
			expect(events(one.stdout).map((event) => event.text ?? event.type)).toEqual(['one\nline \u2028 {"type":"agent_settled"}', "agent_settled"]);
			expect(events(two.stdout).map((event) => event.text ?? event.type)).toEqual(['two \u2028 {"type":"agent_settled"}', "agent_settled"]);
			expect(events(two.stdout)[0].pid).toBe(events(one.stdout)[0].pid);
			await pi.close();
			const [argv, ...commands] = readFileSync(join(dir, "log"), "utf8").trim().split("\n");
			expect(commands).toEqual(["prompt", "prompt", "end"]);
			expect(JSON.parse(argv).slice(0, 2)).toEqual(["--mode", "rpc"]);
			expect(JSON.parse(argv).slice(JSON.parse(argv).indexOf("-e"))).toEqual(["-e", "/x.ts", "--exclude-tools", "ls", "--tools", "+codemode", "--model", "p/m", "--thinking", "off"]);
		});
	});

	it("keeps a character whole that arrives in two chunks", async () => {
		await withPi(`() => {
			${started}
			const text = Buffer.from(JSON.stringify({ type: "turn_end", text: "é" }) + "\\n");
			const cut = text.indexOf(0xc3) + 1;
			process.stdout.write(text.subarray(0, cut));
			setTimeout(() => { process.stdout.write(text.subarray(cut)); say({ type: "agent_settled" }); }, 50);
		}`, async (pi) => {
			expect(events((await pi.ask("one", 10_000)).stdout)[0]).toEqual({ type: "turn_end", text: "é" });
		});
	});

	it("aborts an answer past its time, and takes the next prompt", async () => {
		await withPi(`({ type }) => { if (type === "abort" || prompts === 2) say({ type: "agent_settled" }); else ${started} }`, async (pi) => {
			expect(await pi.ask("slow", 200)).toMatchObject({ code: 0, timedOut: true });
			expect(pi.ended()).toBe(false);
			expect(await pi.ask("quick", 10_000)).toMatchObject({ code: 0, timedOut: false });
		});
	});

	it("kills a Pi that ignores the abort, and answers what follows at once as ended", async () => {
		await withPi(`() => {}`, async (pi) => {
			expect(await pi.ask("stuck", 200, 200)).toMatchObject({ code: null, timedOut: true });
			expect(await pi.ask("next", 60_000)).toMatchObject({ code: null, timedOut: false, stdout: "" });
		});
	});

	it("ends the answer of a Pi that dies in the middle, with what it said", async () => {
		await withPi(`() => { ${started} say({ type: "turn_end" }); process.stderr.write("out of memory"); process.exitCode = 3; process.stdin.destroy(); }`, async (pi) => {
			const answer = await pi.ask("one", 60_000);
			expect(answer).toMatchObject({ code: 3, timedOut: false, stderr: "out of memory" });
			expect(events(answer.stdout)).toEqual([{ type: "turn_end" }]);
			expect(pi.ended()).toBe(true);
			expect(await pi.ask("two", 60_000)).toMatchObject({ code: 3, stdout: "" });
		});
	});

	it("never takes an exit without an answer for one, though its code is 0", async () => {
		await withPi(`() => process.stdin.destroy()`, async (pi) => {
			expect(await pi.ask("one", 60_000)).toMatchObject({ code: null });
		});
	});

	it("ends at once on a prompt Pi refuses or starts no work on", async () => {
		await withPi(`() => say({ type: "response", command: "prompt", ...(prompts === 1 ? { success: false, error: "No API key" } : { success: true, data: { disposition: "handled" } }) })`, async (pi) => {
			expect(await pi.ask("one", 60_000)).toMatchObject({ code: null, stderr: expect.stringContaining("No API key") });
			expect(await pi.ask("two", 60_000)).toMatchObject({ code: null, stderr: expect.stringContaining("handled") });
		});
	});
});
