import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { Value } from "typebox/value";
import { Type } from "typebox";
import init from "../index.js";
import { applyCodemodeIntegration } from "../src/codemode-integration.js";

const directories: string[] = [];
afterEach(() => {
  for (const cwd of directories.splice(0)) rmSync(cwd, { recursive: true, force: true });
});
function harness() {
  const cwd = mkdtempSync(join(tmpdir(), "codemode-errors-"));
  directories.push(cwd);
  const tools = new Map<string, any>();
  const handlers: Record<string, Function> = {};
  init({ registerTool(t: any) { tools.set(t.name, t); }, on(n: string, h: Function) { handlers[n] = h; },
    events: { emit() {}, on() {} } } as any);
  let n = 0;
  const call = async (name: string, args: any) => {
    const id = "script/" + n++;
    const result = await tools.get(name).execute(id, args, undefined, undefined, { cwd });
    const override = await handlers.tool_result({ ...result, type: "tool_result", toolName: name, toolCallId: id,
      parentToolCallId: "script", input: args }, { cwd });
    return { ...result, ...override };
  };
  return { cwd, tools, call };
}

it("opts into a coded missing-file execute value", async () => {
  const { call, tools } = harness();
  const missing = await call("read", { path: "missing.ts", errorMode: "value" });
  if (!missing.structuredContent?.error?.code) throw new Error("Opt-in failure code is missing");
  expect(missing.structuredContent).toMatchObject({ tool: "read", ok: false, error: { code: "file-not-found" } });
  expect(missing.isError).toBe(true);
  expect(Value.Check(tools.get("read").outputSchema, missing.structuredContent)).toBe(true);
});

it.each([{}, { errorMode: "throw" }])("retains the default rejection surface (%j)", async mode => {
  const { call } = harness();
  const result = await call("read", { path: "missing.ts", ...mode });
  expect(result.isError).toBe(true);
  expect(result.structuredContent).toBeUndefined();
});

it("exposes execute-owned invalid-input codes", async () => {
  const { call } = harness();
  const invalid = await call("read", { path: "a.ts", offset: -1, errorMode: "value" });
  expect(invalid.structuredContent.error.code).toBe("invalid-offset");
});

it("does not bypass required-null preparation", () => {
  const { tools } = harness();
  expect(() => tools.get("read").prepareArguments({ path: null, errorMode: "value" }))
    .toThrow("Invalid path: expected string, received null.");
});

it("returns a stale-hash code without changing file bytes", async () => {
  const { call, cwd } = harness();
  writeFileSync(join(cwd, "a.ts"), "const a = 1;\nconst b = 2;\n");
  const old = (await call("read", { path: "a.ts" })).structuredContent;
  const before = "const a = 9;\nconst b = 2;\n";
  writeFileSync(join(cwd, "a.ts"), before);
  const conflict = await call("edit", { path: "a.ts", errorMode: "value", edits: [
    { set_line: { anchor: old.lines[0].anchor, new_text: "const a = 3;" } },
  ] });
  expect(conflict.structuredContent.error.code).toBe("hash-mismatch");
  expect(readFileSync(join(cwd, "a.ts"), "utf8")).toBe(before);
});

it("returns an overlap code atomically", async () => {
  const { call, cwd, tools } = harness();
  const before = "const a = 9;\nconst b = 2;\n";
  writeFileSync(join(cwd, "a.ts"), before);
  const fresh = (await call("read", { path: "a.ts" })).structuredContent;
  const overlap = await call("edit", { path: "a.ts", errorMode: "value", edits: [
    { replace_lines: { start_anchor: fresh.lines[0].anchor, end_anchor: fresh.lines[1].anchor, new_text: "gone" } },
    { replace_lines: { start_anchor: fresh.lines[1].anchor, end_anchor: fresh.lines[1].anchor, new_text: "conflict" } },
  ] });
  expect(overlap.structuredContent).toMatchObject({ ok: false, error: { code: "overlapping-edit" } });
  expect(Value.Check(tools.get("edit").outputSchema, overlap.structuredContent)).toBe(true);
  expect(readFileSync(join(cwd, "a.ts"), "utf8")).toBe(before);
});

const MALFORMED = ["abc", "0:abc", "after line two"];
const ANCHOR_FIELDS: Array<[string, (bad: string, good: string) => unknown]> = [
  ["set_line", (bad) => ({ set_line: { anchor: bad, new_text: "x" } })],
  ["insert_after", (bad) => ({ insert_after: { anchor: bad, new_text: "x" } })],
  ["replace_lines", (bad, good) => ({ replace_lines: { start_anchor: good, end_anchor: bad, new_text: "x" } })],
  ["copy_lines", (bad, good) => ({ copy_lines: { start_anchor: good, end_anchor: good, after_anchor: bad } })],
];
it.each(MALFORMED.flatMap((bad) => ANCHOR_FIELDS.map(([field, build]) => [bad, field, build] as const)))(
  "returns an invalid-anchor code for %j in %s without writing", async (bad, _field, build) => {
    const { call, cwd, tools } = harness();
    const before = "const a = 9;\nconst b = 2;\n";
    writeFileSync(join(cwd, "a.ts"), before);
    const fresh = (await call("read", { path: "a.ts" })).structuredContent;
    const result = await call("edit", { path: "a.ts", errorMode: "value", edits: [build(bad, fresh.lines[0].anchor)] });
    expect(result.structuredContent).toMatchObject({ tool: "edit", ok: false, error: { code: "invalid-anchor" } });
    expect(Value.Check(tools.get("edit").outputSchema, result.structuredContent)).toBe(true);
    expect(readFileSync(join(cwd, "a.ts"), "utf8")).toBe(before);
  },
);

it("keeps today's invalid-anchor messages", async () => {
  const { call, cwd } = harness();
  writeFileSync(join(cwd, "a.ts"), "const a = 9;\n");
  await call("read", { path: "a.ts" });
  const bare = await call("edit", { path: "a.ts", errorMode: "value", edits: [{ set_line: { anchor: "abc", new_text: "x" } }] });
  expect(bare.structuredContent.error.message).toBe('Invalid line reference "abc". Expected "LINE:HASH" (e.g. "5:abc").');
  const zero = await call("edit", { path: "a.ts", errorMode: "value", edits: [{ set_line: { anchor: "0:abc", new_text: "x" } }] });
  expect(zero.structuredContent.error.message).toBe('Line 0 does not exist: line numbers start at 1 (anchor "0:abc").');
});

it("returns path-not-found for a grep on a missing path", async () => {
  const { call, cwd, tools } = harness();
  const result = await call("grep", { pattern: "x", path: "nope", errorMode: "value" });
  expect(result.structuredContent).toMatchObject({
    tool: "grep", ok: false, error: { code: "path-not-found", message: `Path not found: ${join(cwd, "nope")}` },
  });
  expect(Value.Check(tools.get("grep").outputSchema, result.structuredContent)).toBe(true);
});

it("returns invalid-params-combo for a regex ripgrep can't parse, the literal hint kept", async () => {
  const { call, cwd } = harness();
  writeFileSync(join(cwd, "a.ts"), "foo(\n");
  const result = await call("grep", { pattern: "foo(", path: "a.ts", errorMode: "value" });
  expect(result.structuredContent).toMatchObject({ tool: "grep", ok: false, error: { code: "invalid-params-combo" } });
  expect(result.structuredContent.error.message).toMatch(/^rg: regex parse error[\s\S]*\n\nHint: .*literal: true\.$/);
});

it("returns invalid-params-combo for a glob ripgrep can't parse", async () => {
  const { call, cwd } = harness();
  writeFileSync(join(cwd, "a.ts"), "foo\n");
  const result = await call("grep", { pattern: "foo", glob: "{[", errorMode: "value" });
  expect(result.structuredContent).toMatchObject({ tool: "grep", ok: false, error: { code: "invalid-params-combo" } });
  expect(result.structuredContent.error.message).toMatch(/^rg: error parsing glob '\{\['/);
});

it("still rejects a grep failure it has no code for, such as an abort", async () => {
  const { tools, cwd } = harness();
  await expect(tools.get("grep").execute("g", { pattern: "x", errorMode: "value" }, AbortSignal.abort(), undefined, { cwd }))
    .rejects.toThrow("Operation aborted");
});

it("fails a grep on a missing path with today's message outside value mode", async () => {
  const { call, cwd } = harness();
  const result = await call("grep", { pattern: "x", path: "nope" });
  expect(result.isError).toBe(true);
  expect(result.content).toEqual([{ type: "text", text: `Path not found: ${join(cwd, "nope")}` }]);
  expect(result.structuredContent).toBeUndefined();
});

it("leaves successful values unchanged in value mode", async () => {
  const { call, cwd } = harness();
  writeFileSync(join(cwd, "a.ts"), "const a = 9;\n");
  const normal = await call("read", { path: "a.ts" });
  const optedIn = await call("read", { path: "a.ts", errorMode: "value" });
  expect(optedIn.structuredContent).toEqual(normal.structuredContent);
});

it("does not catch arbitrary thrown host exceptions", async () => {
  const tool: any = applyCodemodeIntegration({
    name: "read", label: "", description: "", parameters: Type.Object({}),
    async execute() { throw new Error("host abort"); },
  });
  await expect(tool.execute("x", { errorMode: "value" })).rejects.toThrow("host abort");
});

it("does not invent values for uncoded errors", async () => {
  const tool: any = applyCodemodeIntegration({
    name: "read", label: "", description: "", parameters: Type.Object({}),
    async execute() { return { isError: true, content: [{ type: "text", text: "blocked" }], details: {} }; },
  } as any);
  expect((await tool.execute("x", { errorMode: "value" })).structuredContent).toBeUndefined();
});
