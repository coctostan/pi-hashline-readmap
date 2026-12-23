// Runs in the `windows` job of .github/workflows/pi-compatibility.yml: nothing off Windows takes these paths.
import { homedir } from "node:os";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { extractShellFileMutationTargets } from "../src/bash-command-state.js";
import { filesIn, runOurs, runPi, textOf, tree } from "./helpers/pi-host-tools.js";
import { h, session, setLine } from "./helpers/tool-session.js";

// Each file's content names it; the root's a.ts is what a lost folder name would reach.
const FILES = {
  "pkg/src/a.ts": 'export const opened = "src";\n',
  "a.ts": 'export const opened = "root";\n',
};
/** `path` as a shell names it: `prefix`, the drive's letter, then the rest with `/`. */
const onDrive = (prefix: string) => (cwd: string, path: string) => {
  const full = join(cwd, path).replaceAll("\\", "/");
  return `${prefix}/${full[0].toLowerCase()}${full.slice(2)}`;
};
const SHELL_FORMS = [
  ["/c/", onDrive("")],
  ["/mnt/c/", onDrive("/mnt")],
  ["/cygdrive/c/", onDrive("/cygdrive")],
  ["~\\", (cwd: string, path: string) => `~\\${relative(homedir(), join(cwd, path))}`],
] as const;
/** Each way a Windows model writes a path, from the path with `/` and its tree. */
const FORMS = [
  ...SHELL_FORMS,
  ["relative with /", (_cwd: string, path: string) => path],
  ["relative with \\", (_cwd: string, path: string) => path.replaceAll("/", "\\")],
  ["C:\\", (cwd: string, path: string) => join(cwd, path)],
  ["C:/", (cwd: string, path: string) => join(cwd, path).replaceAll("\\", "/")],
  ["file://", (cwd: string, path: string) => pathToFileURL(join(cwd, path)).href],
] as const;

describe.runIf(process.platform === "win32")("on Windows a path reaches the file the selected Pi host's own tools reach", () => {
  describe.each(FORMS)("%s", (_form, write) => {
    it("read opens it", async () => {
      const cwd = tree(FILES);
      const path = write(cwd, "pkg/src/a.ts");
      expect(textOf(await runPi("Read", { path }, cwd))).toContain('"src"');
      expect(textOf(await runOurs("read", { path }, cwd))).toContain('"src"');
      expect(filesIn(cwd)).toEqual(FILES);
    });

    it("ls lists its folder", async () => {
      const cwd = tree(FILES);
      const path = write(cwd, "pkg/src");
      expect(textOf(await runPi("Ls", { path }, cwd)).trim()).toBe("a.ts");
      expect((await runOurs("ls", { path }, cwd)).details.ptcValue.entries.map((entry: any) => entry.name)).toEqual(["a.ts"]);
      expect(filesIn(cwd)).toEqual(FILES);
    });

    it("find searches its folder", async () => {
      const cwd = tree(FILES);
      const path = write(cwd, "pkg/src");
      expect(textOf(await runPi("Find", { path, pattern: "*.ts" }, cwd)).trim()).toBe("a.ts");
      expect((await runOurs("find", { path, pattern: "*.ts" }, cwd)).details.ptcValue.entries.map((entry: any) => entry.path)).toEqual(["pkg/src/a.ts"]);
      expect(filesIn(cwd)).toEqual(FILES);
    });

    it("grep anchors its match", async () => {
      const cwd = tree(FILES);
      const path = write(cwd, "pkg/src/a.ts");
      expect(textOf(await runPi("Grep", { path, pattern: "opened" }, cwd))).toContain('"src"');
      const rows = textOf(await runOurs("grep", { path, pattern: "opened" }, cwd)).match(/>>1:[0-9a-f]{3}\|.*$/gm);
      expect(rows).toHaveLength(1);
      expect(rows![0]).toContain('"src"');
      expect(filesIn(cwd)).toEqual(FILES);
    });

    it("ast_search searches its folder", async () => {
      const cwd = tree(FILES);
      const result = await runOurs("ast_search", { path: write(cwd, "pkg/src"), pattern: "export const opened = $A", lang: "ts" }, cwd);
      expect(result.details.ptcValue.files.map((file: any) => file.path)).toEqual([join(cwd, "pkg/src/a.ts")]);
    });

    it("edit changes it and nothing else", async () => {
      const [cwd, piCwd] = [tree(FILES), tree(FILES)];
      await runPi("Edit", { path: write(piCwd, "pkg/src/a.ts"), edits: [{ oldText: "opened", newText: "edited" }] }, piCwd);
      await runOurs("edit", { path: write(cwd, "pkg/src/a.ts"), edits: [{ replace: { old_text: "opened", new_text: "edited" } }] }, cwd);
      expect(filesIn(cwd)).toEqual({ ...FILES, "pkg/src/a.ts": 'export const edited = "src";\n' });
      expect(filesIn(cwd)).toEqual(filesIn(piCwd));
    });

    it.each(["pkg/src/a.ts", "new/b.ts"])("write puts %s there and nothing else", async (name) => {
      const [cwd, piCwd] = [tree(FILES), tree(FILES)];
      await runPi("Write", { path: write(piCwd, name), content: "written\n" }, piCwd);
      await runOurs("write", { path: write(cwd, name), content: "written\n" }, cwd);
      expect(filesIn(cwd)).toEqual({ ...FILES, [name]: "written\n" });
      expect(filesIn(cwd)).toEqual(filesIn(piCwd));
    });
  });

  it("a CRLF file edited by anchor keeps its line endings", async () => {
    const files = { "crlf.txt": "one\r\ntwo\r\nthree\r\n" };
    const [cwd, piCwd] = [tree(files), tree(files)];
    await runPi("Edit", { path: "crlf.txt", edits: [{ oldText: "two", newText: "2" }] }, piCwd);
    const anchor = textOf(await runOurs("read", { path: "crlf.txt" }, cwd)).match(/2:[0-9a-f]{3}/)![0];
    await runOurs("edit", { path: "crlf.txt", edits: [{ set_line: { anchor, new_text: "2" } }] }, cwd);
    expect(filesIn(cwd)).toEqual({ "crlf.txt": "one\r\n2\r\nthree\r\n" });
    expect(filesIn(cwd)).toEqual(filesIn(piCwd));
  });
});

describe.runIf(process.platform === "win32")("on Windows a file keeps its name, as by the selected Pi host's own tools, when changed by", () => {
  const files = { "src/a.ts": "old\n", "src/longfilename.ts": "old\n" };
  it.each([
    ["other capitals", "SRC/A.TS", { ...files, "src/a.ts": "new\n" }],
    ["its short name", "src/LONGFI~1.TS", { ...files, "src/longfilename.ts": "new\n" }],
  ])("%s", async (_label, path, expected) => {
    const [edited, piEdited, written, piWritten] = [tree(files), tree(files), tree(files), tree(files)];
    await runPi("Edit", { path, edits: [{ oldText: "old", newText: "new" }] }, piEdited);
    await runPi("Write", { path, content: "new\n" }, piWritten);
    expect([filesIn(piEdited), filesIn(piWritten)]).toEqual([expected, expected]);
    await runOurs("edit", { path, edits: [{ replace: { old_text: "old", new_text: "new" } }] }, edited);
    await runOurs("write", { path, content: "new\n" }, written);
    expect({ edit: filesIn(edited), write: filesIn(written) }).toEqual({ edit: expected, write: expected });
  });

  it("write, which gives a new file the capitals typed", async () => {
    const [cwd, piCwd] = [tree(files), tree(files)];
    await runPi("Write", { path: "SRC/B.TS", content: "new\n" }, piCwd);
    await runOurs("write", { path: "SRC/B.TS", content: "new\n" }, cwd);
    expect(filesIn(cwd)).toEqual({ ...files, "src/B.TS": "new\n" });
    expect(filesIn(cwd)).toEqual(filesIn(piCwd));
  });
});

const PATTERN_FILES = Object.fromEntries([
  "src/a.ts", "src/.b.ts", "src/deep/a.ts", "pkg/src/a.ts", "Lib/x.ts", "..cache/a.ts",
  "app/(auth)/p.ts", "app/auth/p.ts", "app/[id]/p.ts", "app/i/p.ts", "app/x+/p.ts", "app/xx/p.ts", "app/+(i)/p.ts",
  "nums/f0.ts", "nums/f2.ts", "nums/f5.ts", "nums/f10.ts", "nums/f02.ts", "nums/f-02.ts", "nums/f0-2.ts", "nums/f100001.ts",
].map((name) => [name, ""]));
const IN_SRC = ["src/.b.ts", "src/a.ts"];
const absolute = (name: string) => (cwd: string) => join(cwd, name);

describe.runIf(process.platform === "win32").each([["with fd", true], ["without fd", false]])("on Windows a path pattern finds what the selected Pi host's own find does, %s", (_label, withFd) => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each<[string, string | ((cwd: string) => string), string[]]>([
    ["with /", "src/*.ts", IN_SRC],
    ["with \\", "src\\*.ts", IN_SRC],
    ["with \\ doubled", "src\\\\*.ts", IN_SRC],
    ["behind .\\", ".\\src\\*.ts", IN_SRC],
    ["behind **/", "**/a.ts", ["..cache/a.ts", "pkg/src/a.ts", "src/a.ts", "src/deep/a.ts"]],
    ["ending in \\**", "src\\**", [...IN_SRC, "src/deep/a.ts"]],
    ["all lowercase", "lib\\*.ts", ["Lib/x.ts"]],
    ["by other capitals", "SRC\\*.ts", []],
    ["absolute with C:\\", absolute("src\\*.ts"), IN_SRC],
    ["absolute with C:/", (cwd) => absolute("src/*.ts")(cwd).replaceAll("\\", "/"), IN_SRC],
    ["absolute with c:\\", (cwd) => absolute("src\\*.ts")(cwd).replace(/^./, (drive) => drive.toLowerCase()), IN_SRC],
    ["absolute, all lowercase", (cwd) => absolute("lib\\*.ts")(cwd).toLowerCase(), ["Lib/x.ts"]],
    ["naming (auth)", "app\\(auth)\\*.ts", ["app/(auth)/p.ts"]],
    ["naming +(i)", "app/+(i)/*.ts", ["app/+(i)/p.ts"]],
    ["with [id]", "app/[id]/*.ts", ["app/i/p.ts"]],
    ["with [id] and no wildcard", "app/[id]/p.ts", ["app/i/p.ts"]],
    ["with [!a]", "app/[!a]/*.ts", ["app/i/p.ts"]],
    ["with {1..10}", "nums/f{1..10}.ts", ["nums/f10.ts", "nums/f2.ts", "nums/f5.ts"]],
    ["with {10..0..5}", "nums/f{10..0..5}.ts", ["nums/f0.ts", "nums/f10.ts", "nums/f5.ts"]],
    ["with {01..10}", "nums/f{01..10}.ts", ["nums/f02.ts", "nums/f10.ts"]],
    ["with {-02..-01}", "nums/f{-02..-01}.ts", ["nums/f-02.ts"]],
    ["with {11..100001}", "nums/f{11..100001}.ts", ["nums/f100001.ts"]],
    ["with {a..j}", "app/{a..j}/p.ts", ["app/i/p.ts"]],
    ["with {a..j..3}", "app/{a..j..3}/p.ts", []],
    ["with [ix]+", "app/[ix]+/*.ts", ["app/x+/p.ts"]],
  ])("%s", async (_form, write, expected) => {
    const cwd = tree(PATTERN_FILES);
    const pattern = typeof write === "string" ? write : write(cwd);
    const piText = textOf(await runPi("Find", { pattern }, cwd)).trim();
    expect(piText === "No files found matching pattern" ? [] : piText.split("\n").filter((path) => !path.endsWith("/")).sort()).toEqual(expected);
    if (!withFd) vi.stubEnv("PATH", "");
    expect((await runOurs("find", { pattern }, cwd)).details.ptcValue.entries.map((entry: any) => entry.path).sort()).toEqual(expected);
  });
});

describe.runIf(process.platform === "win32")("on Windows a shell's path keeps anchors and freshness on the file it names", () => {
  describe.each(SHELL_FORMS)("%s", (_form, write) => {
    it("edit by it takes the anchors of a read by name", async () => {
      const s = session({ "a.txt": "a\nb\n" });
      const read = await s.read("a.txt");
      const edited = await s.edit(write(s.dir, "a.txt"), setLine(1, "a", "A"));
      expect(edited.isError, edited.text).toBe(false);
      expect(s.files()).toEqual({ "a.txt": "A\nb\n" });
      expect(s.isStale(read.id)).toBe(true);
    });

    it("edit's from_path moves lines out of the file it names", async () => {
      const s = session({ "a.txt": "a\nb\n", "to.txt": "x\n" });
      await s.read("a.txt");
      await s.read("to.txt");
      const edited = await s.edit("to.txt", { move_lines: { from_path: write(s.dir, "a.txt"), start_anchor: `1:${h("a")}`, end_anchor: `1:${h("a")}`, after_anchor: `1:${h("x")}` } });
      expect(edited.isError, edited.text).toBe(false);
      expect(s.files()).toEqual({ "a.txt": "b\n", "to.txt": "x\na\n" });
    });
  });

  const quoted = (path: string) => `'${path.replaceAll("'", "'\\''")}'`;
  it.each([
    ["the file by its path", (file: string, _folder: string) => `rm ${quoted(file)}`],
    ["it by name after a cd", (_file: string, folder: string) => `cd ${quoted(folder)} && rm a.txt`],
  ])("a bash command deleting %s marks its read stale", async (_label, command) => {
    const s = session({ "a.txt": "a\n" });
    const read = await s.read("a.txt");
    await s.call("bash", { command: command(onDrive("")(s.dir, "a.txt"), onDrive("")(s.dir, "")) });
    expect(s.files()).toEqual({});
    expect(s.isStale(read.id)).toBe(true);
  });

  // Git Bash has no /mnt/c or /cygdrive/c (rm there: no such file), but Pi may run WSL's or Cygwin's bash, so no file is deleted here.
  it.each([
    ["rm /mnt/c/repo/a.ts", "C:\\repo\\a.ts"],
    ["rm /cygdrive/c/repo/a.ts", "C:\\repo\\a.ts"],
    ["rm /c/RUNNER~1/a~1.ts", "C:\\RUNNER~1\\a~1.ts"],
    ["cd /c/RUNNER~1 && rm a.ts", "C:\\RUNNER~1\\a.ts"],
  ])("the bash command %j changes %s", (command, file) => {
    expect(extractShellFileMutationTargets(command, "D:\\other")).toEqual([file]);
  });

  it.each(["rm ~/a.ts", "rm ~\\\\a.ts", "cd ~/repo && rm a.ts"])("the bash command %j names no file, its ~ unread", (command) => {
    expect(extractShellFileMutationTargets(command, "D:\\other")).toEqual([]);
  });
});
