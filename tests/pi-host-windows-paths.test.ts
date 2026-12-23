// Runs in the `windows` job of .github/workflows/pi-compatibility.yml: nothing off Windows takes these paths.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { filesIn, runOurs, runPi, textOf, tree } from "./helpers/pi-host-tools.js";

// Each file's content names it; the root's a.ts is what a lost folder name would reach.
const FILES = {
  "pkg/src/a.ts": 'export const opened = "src";\n',
  "a.ts": 'export const opened = "root";\n',
};
/** Each way a Windows model writes a path, from the path with `/` and its tree. */
const FORMS = [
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
