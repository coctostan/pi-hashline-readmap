import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isFdAvailable, _testable, registerFindTool } from "../src/find.js";

// Expected values follow Pi 1.7.0's find (dist/core/tools/find.js) and the owner's 2026-11-29 ruling.
let root: string;
const fdInstalled = isFdAvailable();

function getFindTool(): any {
  let captured: any = null;
  registerFindTool({ registerTool(def: any) { captured = def; } } as any);
  return captured;
}

async function run(params: Record<string, unknown>) {
  const result = await getFindTool().execute("tc", params, new AbortController().signal, undefined, { cwd: root });
  const text: string = result.content[0].text;
  const paths: string[] = result.details?.ptcValue?.entries?.map((e: { path: string }) => e.path) ?? [];
  return { text, paths: [...paths].sort() };
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "find-path-pattern-"));
  for (const file of ["src/a.ts", "src/deep/c.ts", "pkg/src/b.ts", "Lib/x.ts", "README.md", "work[1]/src/w.ts"]) {
    mkdirSync(join(root, file, ".."), { recursive: true });
    writeFileSync(join(root, file), "");
  }
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

for (const variant of ["fd", "fallback"] as const) {
  describe.skipIf(variant === "fd" && !fdInstalled)(`find path patterns (${variant})`, () => {
    // Known to fail on Windows until windows-best-effort (Windows paths work as Pi's do)'s slice 3 (Path patterns find files on Windows).
    const onWindows = process.platform === "win32";
    const itByPath = it.skipIf(onWindows && variant === "fd");
    const itByAbsolutePath = it.skipIf(onWindows);
    const original = _testable.isFdAvailable;
    afterEach(() => { _testable.isFdAvailable = original; });
    async function find(params: Record<string, unknown>) {
      _testable.isFdAvailable = () => variant === "fd";
      _testable.fdHintShown = true;
      return run(params);
    }

    itByPath("anchors a pattern with / at the search path", async () => {
      expect((await find({ pattern: "src/*.ts" })).paths).toEqual(["src/a.ts"]);
    });

    itByPath("finds nested matches through a leading **", async () => {
      expect((await find({ pattern: "**/src/*.ts" })).paths).toEqual(["pkg/src/b.ts", "src/a.ts", "work[1]/src/w.ts"]);
    });

    itByPath("drops a leading ./", async () => {
      expect((await find({ pattern: "./src/*.ts" })).paths).toEqual(["src/a.ts"]);
    });

    it("answers a bare ./ with no files rather than an error", async () => {
      expect((await find({ pattern: "./" })).text).toBe("No files found matching pattern: ./");
    });

    itByPath("finds what is under src with src/**, but not src itself", async () => {
      expect((await find({ pattern: "src/**", type: "any" })).paths).toEqual(["src/a.ts", "src/deep", "src/deep/c.ts"]);
    });

    itByAbsolutePath("matches an absolute pattern as given", async () => {
      expect((await find({ pattern: join(root, "src/*.ts") })).paths).toEqual(["src/a.ts"]);
    });

    itByPath("reads the pattern from path, printing results from the cwd", async () => {
      expect((await find({ pattern: "src/*.ts", path: "pkg" })).paths).toEqual(["pkg/src/b.ts"]);
    });

    itByPath("takes glob characters in path literally", async () => {
      expect((await find({ pattern: "src/*.ts", path: "work[1]" })).paths).toEqual(["work[1]/src/w.ts"]);
    });

    it("ignores case for an all-lowercase name", async () => {
      expect((await find({ pattern: "readme.md" })).paths).toEqual(["README.md"]);
    });

    itByPath("ignores case for an all-lowercase path", async () => {
      expect((await find({ pattern: "lib/*.ts" })).paths).toEqual(["Lib/x.ts"]);
    });

    it("keeps case for a pattern with a capital, with no basename hint when empty", async () => {
      const result = await find({ pattern: "Src/*.ts" });
      expect(result.paths).toEqual([]);
      expect(result.text).toBe("No files found matching pattern: Src/*.ts");
    });
  });
}
