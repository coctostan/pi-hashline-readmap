import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";
import init from "../../index.js";
import { computeLineHash } from "../../src/hashline.js";

export const h = (text: string) => computeLineHash(1, text);
export const setLine = (line: number, old: string, new_text: string) => ({ set_line: { anchor: `${line}:${h(old)}`, new_text } });

const base = realpathSync(mkdtempSync(join(tmpdir(), "tool-session-")));
afterAll(() => rmSync(base, { recursive: true, force: true }));
/** A new folder; its name's space and apostrophe hold a test's bash commands to quoting it. */
export const folder = () => mkdtempSync(join(base, "it's a "));

/** A session of the extension's tools, each call passing through its handlers as Pi's would. */
export function session(files: Record<string, string>) {
  const dir = folder();
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
  const tools = new Map<string, any>();
  const handlers: Record<string, Function> = {};
  init({
    registerTool: (definition: any) => void tools.set(definition.name, definition),
    on: (event: string, handler: Function) => void (handlers[event] = handler),
    events: { emit() {}, on() {} },
  } as any);
  const ctx = { cwd: dir, sessionManager: { getSessionId: () => "path-spelling", getSessionFile: () => undefined } };
  const messages: any[] = [];
  async function call(toolName: string, input: Record<string, unknown>) {
    const toolCallId = `${toolName}-${messages.length}`;
    await handlers.tool_call?.({ type: "tool_call", toolName, toolCallId, input }, ctx);
    const result = await tools.get(toolName).execute(toolCallId, input, new AbortController().signal, undefined, ctx);
    const event = { type: "tool_result", toolName, toolCallId, input, content: result.content, details: result.details, isError: result.isError === true };
    const final = { ...result, ...await handlers.tool_result?.(event, ctx) };
    messages.push({ role: "toolResult", toolCallId, toolName, content: final.content, details: final.details, isError: event.isError, timestamp: messages.length });
    return { id: toolCallId, isError: event.isError, text: final.content.map((item: any) => item.text ?? "").join("\n"), details: result.details };
  }
  return {
    dir,
    call,
    read: (path: string) => call("read", { path }),
    edit: (path: string, ...edits: unknown[]) => call("edit", { path, edits }),
    isStale: (id: string) => {
      const shown = handlers.context({ type: "context", messages }, {})?.messages ?? messages;
      return shown.find((message: any) => message.toolCallId === id).details.contextHygieneStale?.status === "stale";
    },
    callText: (toolName: string, args: object, context = {}) =>
      tools.get(toolName).renderCall(args, { fg: (_: string, text: string) => text, bold: (text: string) => text }, { cwd: dir, ...context }).render(1000).join("\n"),
    files: () => Object.fromEntries(readdirSync(dir).map((name) => [name, readFileSync(join(dir, name), "utf8")])),
  };
}
