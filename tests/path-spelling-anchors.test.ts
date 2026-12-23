import { existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { resetCapabilitiesCache, setCapabilities } from "@earendil-works/pi-tui";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import init from "../index.js";
import { computeLineHash, ensureHashInit } from "../src/hashline.js";
import { buildPendingEditPreviewData, buildPendingWritePreviewData } from "../src/pending-diff-preview.js";
import { ServedLines } from "../src/served-lines.js";
import { isSgAvailable } from "../src/sg.js";

beforeAll(async () => {
  await ensureHashInit();
});
afterEach(() => {
  resetCapabilitiesCache();
  vi.unstubAllEnvs();
});

// The name macOS gives a screenshot, U+202F before PM, and the plain space a model types.
const SHOT = "Shot 1.02\u202FPM.txt";
const TYPED = "Shot 1.02 PM.txt";
const DECOMPOSED = "cafe\u0301.txt";
const COMPOSED = "caf\u00E9.txt";

const h = (text: string) => computeLineHash(1, text);
const folder = () => realpathSync(mkdtempSync(join(tmpdir(), "path-spelling-")));

/** A session of the extension's tools, each call passing through its handlers as Pi's would. */
function session(files: Record<string, string>) {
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

const setLine = (line: number, old: string, new_text: string) => ({ set_line: { anchor: `${line}:${h(old)}`, new_text } });

describe("anchors and freshness follow the file opened", () => {
  it.each([
    ["the name", SHOT, "a plain space", TYPED, SHOT],
    ["a plain space", TYPED, "the name", SHOT, SHOT],
    ["the name", DECOMPOSED, "its composed form", COMPOSED, DECOMPOSED],
    ["its composed form", COMPOSED, "the name", DECOMPOSED, DECOMPOSED],
  ])("a file read by %s (%j) is edited by %s (%j) with no re-read", async (_r, readBy, _e, editBy, name) => {
    const s = session({ [name]: "a\nb\n" });
    const read = await s.read(readBy);
    const edited = await s.edit(editBy, setLine(1, "a", "A"));
    expect(edited.isError, edited.text).toBe(false);
    expect(s.files()).toEqual({ [name]: "A\nb\n" });
    expect(s.isStale(read.id)).toBe(true);
  });

  it("a file read by a file URL is edited by its name", async () => {
    const s = session({ [SHOT]: "a\nb\n" });
    await s.read(`${pathToFileURL(s.dir).href}/Shot%201.02%20PM.txt`);
    expect((await s.edit(SHOT, setLine(1, "a", "A"))).isError).toBe(false);
    expect(s.files()).toEqual({ [SHOT]: "A\nb\n" });
  });

  it.each([
    [TYPED, SHOT],
    [COMPOSED, DECOMPOSED],
  ])("an anchor moved by an edit of %j still lands by the other spelling", async (typed, name) => {
    const s = session({ [name]: "a\nb\nc\n" });
    await s.read(name);
    await s.edit(typed, { insert_after: { anchor: `1:${h("a")}`, new_text: "new" } });
    const edited = await s.edit(name, setLine(3, "c", "C"));
    expect(edited.isError, edited.text).toBe(false);
    expect(s.files()).toEqual({ [name]: "a\nnew\nb\nC\n" });
  });

  it.each([
    [TYPED, SHOT],
    [COMPOSED, DECOMPOSED],
  ])("a line changed on disk since a read by %j is not overwritten by the other spelling", async (typed, name) => {
    const s = session({ [name]: "a\nb\nc\n" });
    await s.read(typed);
    writeFileSync(join(s.dir, name), "a\nchanged\nc\n");
    const edited = await s.edit(name, { replace_lines: { start_anchor: `1:${h("a")}`, end_anchor: `3:${h("c")}`, new_text: "z" } });
    expect(edited.isError).toBe(true);
    expect(s.files()).toEqual({ [name]: "a\nchanged\nc\n" });
  });

  it("a file's own lines retyped by its decomposed name are not taken for another file's", async () => {
    const lines = ["one\u00A0two", "three four", "five six"];
    const s = session({ [DECOMPOSED]: `${lines.join("\n")}\n` });
    await s.read(DECOMPOSED);
    const edited = await s.edit(DECOMPOSED, { replace_lines: { start_anchor: `1:${h(lines[0])}`, end_anchor: `3:${h(lines[2])}`, new_text: "one two\nthree four\nfive six" } });
    expect(edited.isError, edited.text).toBe(false);
  });

  it("a write by the name marks a read by another spelling stale", async () => {
    const s = session({ [SHOT]: "a\n" });
    const read = await s.read(TYPED);
    await s.call("write", { path: SHOT, content: "new\n" });
    expect(s.isStale(read.id)).toBe(true);
  });

  it("a deletion by the name marks a read by its composed form stale", async () => {
    const s = session({ [DECOMPOSED]: "a\n" });
    const read = await s.read(COMPOSED);
    await s.call("bash", { command: `rm ${DECOMPOSED}` });
    expect(s.files()).toEqual({});
    expect(s.isStale(read.id)).toBe(true);
  });

  it("a write that creates the typed name leaves the file read by it before fresh", async () => {
    const s = session({ [SHOT]: "a\n" });
    const read = await s.read(TYPED);
    await s.call("write", { path: TYPED, content: "new\n" });
    expect(s.isStale(read.id)).toBe(false);
    expect(s.files()).toEqual({ [SHOT]: "a\n", [TYPED]: "new\n" });
  });
});

describe("edit names the spelling found", () => {
  it("in its result and patch", async () => {
    const s = session({ [SHOT]: "a\n" });
    await s.read(SHOT);
    const edited = await s.edit(TYPED, setLine(1, "a", "A"));
    expect(edited.text).toContain(`Edited ${SHOT}`);
    expect(edited.details.patch).toContain(SHOT);
  });

  it("in a failure on that file, and the typed name when no spelling is found", async () => {
    const s = session({ [SHOT]: "a\n" });
    expect((await s.edit(TYPED, setLine(1, "a", "A"))).text).toContain(`read(${JSON.stringify(SHOT)})`);
    expect((await s.edit("No 1 PM.txt", setLine(1, "a", "A"))).text).toContain("File not found: No 1 PM.txt");
  });
});

it("read names the folder found when the path is one", async () => {
  const s = session({});
  mkdirSync(join(s.dir, "Dir 1\u202FPM.d"));
  const read = await s.read("Dir 1 PM.d");
  expect(read.details.ptcValue.error.code).toBe("path-is-directory");
  expect(read.text).toContain("Dir 1\u202FPM.d");
});

it("a result's recovery call names the file found, even once the typed name exists", async () => {
  const s = session({ [SHOT]: "const a = 1;\n" });
  const calls = [["read", {}], ["read", { offset: 1, charOffset: 0 }], ["grep", { pattern: "const" }], ["ast_search", { pattern: "const a = $A", lang: "ts" }]] as const;
  for (const [tool, args] of calls) {
    if (tool === "ast_search" && !isSgAvailable()) continue;
    const result = await s.call(tool, { path: TYPED, ...args });
    expect(result.isError, result.text).toBe(false);
    expect(result.details.contextHygiene.rehydrate.input.path, tool).toBe(SHOT);
  }
});

describe("from_path by another spelling", () => {
  it.each(["copy_lines", "move_lines"])("%s takes its lines from the file found", async (kind) => {
    const s = session({ [SHOT]: "a\nb\n", "to.txt": "x\n" });
    await s.read(SHOT);
    await s.read("to.txt");
    const edited = await s.edit("to.txt", { [kind]: { from_path: TYPED, start_anchor: `1:${h("a")}`, end_anchor: `1:${h("a")}`, after_anchor: `1:${h("x")}` } });
    expect(edited.isError, edited.text).toBe(false);
    expect(s.files()).toEqual({ [SHOT]: kind === "move_lines" ? "b\n" : "a\nb\n", "to.txt": "x\na\n" });
    if (kind === "move_lines") expect(edited.text).toContain(`out of ${SHOT}`);
  });

  it.each([
    ["another spelling", SHOT, (_dir: string) => TYPED],
    ["its composed form", DECOMPOSED, (_dir: string) => COMPOSED],
    ["an absolute path through ..", SHOT, (dir: string) => `${dir}/../${basename(dir)}/${SHOT}`],
  ])("naming the edited file by %s moves lines within it", async (_label, name, fromPath) => {
    const s = session({ [name]: "a\nb\nc\n" });
    await s.read(name);
    const edited = await s.edit(name, { move_lines: { from_path: fromPath(s.dir), start_anchor: `1:${h("a")}`, end_anchor: `1:${h("a")}`, after_anchor: `3:${h("c")}` } });
    expect(edited.isError, edited.text).toBe(false);
    expect(s.files()).toEqual({ [name]: "b\nc\na\n" });
  });

  it("naming the edited file by a symlink, a hard link or another letter case moves lines within it", async () => {
    const s = session({ "a.txt": "a\nb\nc\n" });
    symlinkSync("a.txt", join(s.dir, "link.txt"));
    linkSync(join(s.dir, "a.txt"), join(s.dir, "hard 1\u202FPM.txt"));
    // Another case names the same file only where the file system ignores case.
    for (const from_path of ["link.txt", "hard 1 PM.txt", ...(existsSync(join(s.dir, "A.TXT")) ? ["A.TXT"] : [])]) {
      await s.call("write", { path: "a.txt", content: "a\nb\nc\n" });
      await s.read(from_path);
      const edited = await s.edit("a.txt", { move_lines: { from_path, start_anchor: `1:${h("a")}`, end_anchor: `1:${h("a")}`, after_anchor: `3:${h("c")}` } });
      expect(edited.isError, edited.text).toBe(false);
      const moved = "b\nc\na\n";
      expect(s.files(), from_path).toEqual({ "a.txt": moved, "link.txt": moved, "hard 1\u202FPM.txt": moved });
    }
  });

  it("a source named by two Unicode forms loses both moved lines", async () => {
    const s = session({ [DECOMPOSED]: "a\nb\nc\n", "to.txt": "x\n" });
    await s.read(DECOMPOSED);
    await s.read("to.txt");
    const move = (from_path: string, line: number, text: string) =>
      ({ move_lines: { from_path, start_anchor: `${line}:${h(text)}`, end_anchor: `${line}:${h(text)}`, after_anchor: `1:${h("x")}` } });
    const edited = await s.edit("to.txt", move(DECOMPOSED, 1, "a"), move(COMPOSED, 3, "c"));
    expect(edited.isError, edited.text).toBe(false);
    expect(s.files()[DECOMPOSED]).toBe("b\n");
  });
});

describe("two files whose names differ only in Unicode form, on a macOS mount that keeps them apart", () => {
  const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
  afterEach(() => void Object.defineProperty(process, "platform", platform));
  const apart = realpathSync(tmpdir());
  writeFileSync(join(apart, DECOMPOSED), "");
  // Linux keeps both names, macOS's own file systems take them as one: there is no such mount to test on there.
  const keepsApart = !existsSync(join(apart, COMPOSED));
  rmSync(join(apart, DECOMPOSED));

  function twoFiles() {
    Object.defineProperty(process, "platform", { ...platform, value: "darwin" });
    return session({ [DECOMPOSED]: "a\nb\nc\n", [COMPOSED]: "a\nb\nc\n", "to.txt": "x\n" });
  }

  it.runIf(keepsApart)("each lose their own moved line", async () => {
    const s = twoFiles();
    for (const path of [DECOMPOSED, COMPOSED, "to.txt"]) await s.read(path);
    const move = (from_path: string, line: number, text: string) =>
      ({ move_lines: { from_path, start_anchor: `${line}:${h(text)}`, end_anchor: `${line}:${h(text)}`, after_anchor: `1:${h("x")}` } });
    const edited = await s.edit("to.txt", move(DECOMPOSED, 1, "a"), move(COMPOSED, 3, "c"));
    expect(edited.isError, edited.text).toBe(false);
    expect(s.files()).toMatchObject({ [DECOMPOSED]: "b\nc\n", [COMPOSED]: "a\nb\n" });
  });

  // Not on Windows: Pi's bash looks for /usr/bin/bash there once the platform reads darwin.
  it.runIf(keepsApart && process.platform !== "win32")("share neither anchors nor freshness, a deletion included", async () => {
    const s = twoFiles();
    const read = await s.read(DECOMPOSED);
    expect((await s.edit(COMPOSED, setLine(1, "a", "A"))).details.ptcValue.error.code).toBe("file-not-read");
    await s.call("write", { path: COMPOSED, content: "new\n" });
    expect(s.isStale(read.id)).toBe(false);
    await s.call("bash", { command: `rm ${DECOMPOSED}` });
    expect(s.isStale(read.id)).toBe(true);
  });
});

describe("the pending preview shows the file the tool will change", () => {
  const edits = [{ replace: { old_text: "a", new_text: "A" } }];

  it("by another spelling for edit, as written for write", async () => {
    const dir = folder();
    writeFileSync(join(dir, SHOT), "a\n");
    expect(await buildPendingEditPreviewData({ path: TYPED, edits }, dir))
      .toMatchObject({ type: "ok", data: { filePath: join(dir, SHOT), nextContent: "A\n" } });
    expect(buildPendingWritePreviewData({ path: TYPED, content: "new\n" }, dir))
      .toMatchObject({ type: "ok", data: { filePath: join(dir, TYPED), headerLabel: "pending create" } });
  });

  it("by ~ and by a file URL, outside the workspace too", async () => {
    const [home, dir] = [folder(), folder()];
    // Windows names the home folder by USERPROFILE.
    for (const name of ["HOME", "USERPROFILE"]) vi.stubEnv(name, home);
    writeFileSync(join(home, "a.txt"), "a\n");
    for (const path of ["~/a.txt", pathToFileURL(join(home, "a.txt")).href]) {
      expect(await buildPendingEditPreviewData({ path, edits }, dir)).toMatchObject({ type: "ok", data: { filePath: join(home, "a.txt") } });
      expect(buildPendingWritePreviewData({ path, content: "new\n" }, dir)).toMatchObject({ type: "ok", data: { headerLabel: "pending overwrite" } });
    }
  });

  it("from a linked cwd, where .. leaves the link's folder as the tools do", async () => {
    const base = folder();
    for (const dir of ["real/project", "project"]) mkdirSync(join(base, dir), { recursive: true });
    symlinkSync("real/project", join(base, "alias"));
    writeFileSync(join(base, "real/project/a.txt"), "a\n");
    writeFileSync(join(base, "project/a.txt"), "a, the file the tools change\n");
    const cwd = join(base, "alias");
    // Outside the workspace, so no preview: never the workspace's own a.txt.
    expect(await buildPendingEditPreviewData({ path: "../project/a.txt", edits }, cwd)).toMatchObject({ type: "skip", reason: "path outside workspace" });
    expect(buildPendingWritePreviewData({ path: "../project/a.txt", content: "new\n" }, cwd)).toMatchObject({ type: "skip", reason: "path outside workspace" });
    expect(await buildPendingEditPreviewData({ path: "a.txt", edits }, cwd)).toMatchObject({ type: "ok", data: { filePath: join(base, "real/project/a.txt") } });
    expect(buildPendingWritePreviewData({ path: "new.txt", content: "new\n" }, cwd)).toMatchObject({ type: "ok", data: { filePath: join(cwd, "new.txt") } });
  });

  it("with an anchor an earlier edit moved, typed by another spelling", async () => {
    const dir = folder();
    const [before, after] = [["s", "t", "}", "u", "}", ""], ["s", "x", "t", "}", "u", "}", ""]];
    writeFileSync(join(dir, SHOT), after.join("\n"));
    const served = new ServedLines();
    served.record(join(dir, SHOT), before.map((raw, index) => ({ line: index + 1, hash: h(raw) })), true);
    served.remapAfterWrite(join(dir, SHOT), before, after, [1, 3, 4, 5, 6, 7]);
    expect(await buildPendingEditPreviewData({ path: TYPED, edits: [setLine(3, "}", "Z")] }, dir, served))
      .toMatchObject({ type: "ok", data: { nextContent: "s\nx\nt\nZ\nu\n}\n" } });
  });
});

it("a pending write by a malformed file URL still shows its call, claiming neither create nor overwrite", () => {
  const s = session({});
  const row = (path: string) => s.callText("write", { path, content: "new\n" }, { argsComplete: true });
  expect(row("new.txt")).toContain("pending create");
  expect(row("file://%zz")).toContain("file://%zz");
  expect(row("file://%zz")).not.toContain("pending");
});

describe("tool links", () => {
  it("open the file found, and for write the file as written", () => {
    setCapabilities({ images: null, trueColor: true, hyperlinks: true });
    const s = session({ [SHOT]: "a\n" });
    const linkTo = (name: string) => `\u001b]8;;${pathToFileURL(join(s.dir, name)).href}\u001b\\`;
    for (const [tool, args] of [["read", {}], ["edit", { edits: [] }], ["ls", {}], ["find", { pattern: "*" }], ["grep", { pattern: "a" }]] as const) {
      expect(s.callText(tool, { path: TYPED, ...args }), tool).toContain(linkTo(SHOT));
    }
    expect(s.callText("write", { path: TYPED, content: "new\n" })).toContain(linkTo(TYPED));
  });
});
