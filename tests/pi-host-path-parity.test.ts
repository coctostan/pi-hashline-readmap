import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { selectCompatHost } from "../scripts/pi-compat-host.mjs";
import { buildPendingEditPreviewData, buildPendingWritePreviewData } from "../src/pending-diff-preview.js";
import { isSgAvailable } from "../src/sg.js";

// Each file's content names it, so a result shows which file a tool opened.
const FILES: Record<string, string> = {
  "@types/global.d.ts": 'export const opened = "at-types";\n',
  "types/global.d.ts": 'export const opened = "types";\n',
  "types/decoy.ts": 'export const opened = "decoy";\n',
  "会議　メモ.md": 'opened = "wide-space";\n',
  "both x.txt": 'opened = "plain-space of two";\n',
  "both　x.txt": 'opened = "wide-space of two";\n',
  "資料　集/inside.ts": 'export const opened = "wide-folder";\n',
  "both dirs/plain.ts": 'export const opened = "plain-space folder";\n',
  "both　dirs/wide.ts": 'export const opened = "wide-space folder";\n',
};
const NAMED = [
  ["@types/global.d.ts", "at-types"],
  ["会議　メモ.md", "wide-space"],
  ["both x.txt", "plain-space of two"],
  ["both　x.txt", "wide-space of two"],
] as const;
const FOLDERS = [
  ["@types", "global.d.ts"],
  ["資料　集", "inside.ts"],
  ["both dirs", "plain.ts"],
  ["both　dirs", "wide.ts"],
] as const;

const base = realpathSync(mkdtempSync(join(tmpdir(), "pi-host-path-parity-")));
let host: any;
let ours: Map<string, { definition: any }>;
let trees = 0;

beforeAll(async () => {
  host = await import(pathToFileURL(join(selectCompatHost().host, "dist/index.js")).href);
  const cwd = join(base, "load");
  const agentDir = join(base, "agent");
  mkdirSync(cwd);
  mkdirSync(agentDir);
  // The checkout's source explicitly: a repo dist/ must not be tested instead.
  const loaded = await host.discoverAndLoadExtensions([resolve(process.cwd(), "index.ts")], cwd, agentDir);
  expect(loaded.errors).toEqual([]);
  ours = loaded.extensions[0].tools;
}, 60_000);
afterEach(() => vi.unstubAllEnvs());
afterAll(() => rmSync(base, { recursive: true, force: true }));

function tree(): string {
  const cwd = join(base, `tree-${trees++}`);
  for (const [name, content] of Object.entries(FILES)) {
    mkdirSync(dirname(join(cwd, name)), { recursive: true });
    writeFileSync(join(cwd, name), content);
  }
  return cwd;
}

function filesIn(cwd: string): Record<string, string> {
  return Object.fromEntries(readdirSync(cwd, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((path) => [path.slice(cwd.length + 1), readFileSync(path, "utf8")]));
}

const textOf = (result: any): string => result.content.map((item: any) => item.text ?? "").join("\n");
const signal = () => new AbortController().signal;

async function runOurs(name: string, params: object, cwd: string): Promise<any> {
  const result = await ours.get(name)!.definition.execute("ours", params, signal(), undefined, { cwd });
  expect(result.isError, textOf(result)).not.toBe(true);
  return result;
}

async function runPi(name: "Read" | "Write" | "Edit" | "Ls" | "Grep", params: object, cwd: string): Promise<any> {
  return host[`create${name}ToolDefinition`](cwd).execute("pi", params, signal(), undefined, { cwd });
}

describe("a path is used as written, as the selected Pi host's own tools use it", () => {
  it.each(NAMED)("read opens %s", async (path, opened) => {
    const cwd = tree();
    expect(textOf(await runPi("Read", { path }, cwd))).toContain(`"${opened}"`);
    expect(textOf(await runOurs("read", { path }, cwd))).toContain(`"${opened}"`);
  });

  it.each(["@types/new.d.ts", "@new/a.ts", "議　事.md", "both x.txt", "both　x.txt"])("write creates %s and nothing else", async (path) => {
    const [cwd, piCwd] = [tree(), tree()];
    await runPi("Write", { path, content: "written\n" }, piCwd);
    await runOurs("write", { path, content: "written\n" }, cwd);
    expect(filesIn(cwd)).toEqual({ ...FILES, [path]: "written\n" });
    expect(filesIn(cwd)).toEqual(filesIn(piCwd));
  });

  it.each(NAMED)("edit changes %s and nothing else", async (path) => {
    const [cwd, piCwd] = [tree(), tree()];
    await runPi("Edit", { path, edits: [{ oldText: "opened", newText: "edited" }] }, piCwd);
    await runOurs("edit", { path, edits: [{ replace: { old_text: "opened", new_text: "edited" } }] }, cwd);
    expect(filesIn(cwd)).toEqual({ ...FILES, [path]: FILES[path].replace("opened", "edited") });
    expect(filesIn(cwd)).toEqual(filesIn(piCwd));
  });

  it.each(FOLDERS)("ls lists %s", async (path, entry) => {
    const cwd = tree();
    expect(textOf(await runPi("Ls", { path }, cwd)).trim()).toBe(entry);
    const result = await runOurs("ls", { path }, cwd);
    expect(result.details.ptcValue.entries.map((item: any) => item.name)).toEqual([entry]);
  });

  it.each(FOLDERS)("find searches %s", async (path, entry) => {
    const cwd = tree();
    // Pi's find needs fd, or downloads it: its operations seam shows the folder it picks without either.
    const searched: string[] = [];
    const operations = { exists: existsSync, glob: (_pattern: string, folder: string) => { searched.push(folder); return []; } };
    await host.createFindToolDefinition(cwd, { operations }).execute("pi", { path, pattern: "*.ts" }, signal(), undefined, { cwd });
    expect(searched).toEqual([join(cwd, path)]);
    const result = await runOurs("find", { path, pattern: "*.ts" }, cwd);
    expect(result.details.ptcValue.entries.map((item: any) => item.path)).toEqual([`${path}/${entry}`]);
  });

  it.each([...NAMED, ["@types", "at-types"], ["資料　集", "wide-folder"]] as const)("grep anchors its match in %s", async (path, opened) => {
    const cwd = tree();
    expect(textOf(await runPi("Grep", { path, pattern: "opened" }, cwd))).toContain(`"${opened}"`);
    const rows = textOf(await runOurs("grep", { path, pattern: "opened" }, cwd)).match(/>>1:[0-9a-f]{3}\|.*$/gm);
    expect(rows).toHaveLength(1);
    expect(rows![0]).toContain(`"${opened}"`);
  });

  it("expands ~ to the home folder", async () => {
    const home = tree();
    vi.stubEnv("HOME", home);
    const cwd = tree();
    writeFileSync(join(home, "only-home.txt"), "at home\n");
    expect(textOf(await runPi("Read", { path: "~/only-home.txt" }, cwd))).toContain("at home");
    expect(textOf(await runOurs("read", { path: "~/only-home.txt" }, cwd))).toContain("at home");
  });
});

describe("a path is used as written where Pi has no counterpart", () => {
  it.skipIf(!isSgAvailable()).each(FOLDERS)("ast_search searches %s", async (path, entry) => {
    const result = await runOurs("ast_search", { path, pattern: "export const opened = $A", lang: "ts" }, tree());
    expect(result.details.ptcValue.files.map((file: any) => basename(file.path))).toEqual([entry]);
  });

  it.each(["copy_lines", "move_lines"])("edit's %s takes its lines from an @ or wide-space from_path", async (kind) => {
    for (const from_path of ["@types/global.d.ts", "会議　メモ.md"]) {
      const cwd = tree();
      const anchorOf = async (path: string) => textOf(await runOurs("read", { path }, cwd)).match(/1:[0-9a-f]{3}/)![0];
      const source = await anchorOf(from_path);
      const after_anchor = await anchorOf("both x.txt");
      await runOurs("edit", { path: "both x.txt", edits: [{ [kind]: { from_path, start_anchor: source, end_anchor: source, after_anchor } }] }, cwd);
      const after = filesIn(cwd);
      expect(after["both x.txt"]).toBe(FILES["both x.txt"] + FILES[from_path]);
      expect(after[from_path]).toBe(kind === "move_lines" ? "" : FILES[from_path]);
      expect(after["types/global.d.ts"]).toBe(FILES["types/global.d.ts"]);
    }
  });

  it.each(["　edge.txt", "edge.txt　", " edge.txt"])("edit's copy_lines takes its lines from '%s', not from edge.txt", async (from_path) => {
    const cwd = tree();
    writeFileSync(join(cwd, from_path), "as named\n");
    writeFileSync(join(cwd, "edge.txt"), "trimmed\n");
    const anchorOf = async (path: string) => textOf(await runOurs("read", { path }, cwd)).match(/1:[0-9a-f]{3}/)![0];
    const source = await anchorOf(from_path);
    const after_anchor = await anchorOf("both x.txt");
    await runOurs("edit", { path: "both x.txt", edits: [{ copy_lines: { from_path, start_anchor: source, end_anchor: source, after_anchor } }] }, cwd);
    expect(filesIn(cwd)["both x.txt"]).toBe(FILES["both x.txt"] + "as named\n");
  });

  it.each(["　edge.txt", "edge.txt　", " edge.txt"])("edit's move_lines takes its lines from '%s', not from edge.txt", async (from_path) => {
    const cwd = tree();
    for (const name of [from_path, "edge.txt"]) writeFileSync(join(cwd, name), "same line\n");
    // Both sources are read, so neither freshness nor the hash can tell a wrong one apart.
    for (const path of [from_path, "edge.txt"]) await runOurs("read", { path }, cwd);
    const anchorOf = async (path: string) => textOf(await runOurs("read", { path }, cwd)).match(/1:[0-9a-f]{3}/)![0];
    const source = await anchorOf(from_path);
    const after_anchor = await anchorOf("both x.txt");
    await runOurs("edit", { path: "both x.txt", edits: [{ move_lines: { from_path, start_anchor: source, end_anchor: source, after_anchor } }] }, cwd);
    expect(filesIn(cwd)).toEqual({ ...FILES, "both x.txt": FILES["both x.txt"] + "same line\n", [from_path]: "", "edge.txt": "same line\n" });
  });
  it("the pending previews show the file an @ path names", async () => {
    const cwd = tree();
    const filePath = join(cwd, "@types/global.d.ts");
    const edits = [{ replace: { old_text: "opened", new_text: "edited" } }];
    expect(await buildPendingEditPreviewData({ path: "@types/global.d.ts", edits }, cwd))
      .toMatchObject({ type: "ok", data: { filePath, previousContent: FILES["@types/global.d.ts"] } });
    expect(buildPendingWritePreviewData({ path: "@types/global.d.ts", content: "new\n" }, cwd))
      .toMatchObject({ type: "ok", data: { filePath, headerLabel: "pending overwrite" } });
    expect(buildPendingWritePreviewData({ path: "@types/new.d.ts", content: "new\n" }, cwd))
      .toMatchObject({ type: "ok", data: { filePath: join(cwd, "@types/new.d.ts"), headerLabel: "pending create" } });
  });
});
