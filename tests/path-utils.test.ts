import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { selectCompatHost } from "../scripts/pi-compat-host.mjs";
import { nativeDrivePath, resolveToCwd } from "../src/path-utils.js";

const DRIVE_PATHS = [
  ["/c/repo/a.ts", "C:\\repo\\a.ts"],
  ["/D/repo/a b.ts", "D:\\repo\\a b.ts"],
  ["/mnt/c/repo/a.ts", "C:\\repo\\a.ts"],
  ["/cygdrive/c/repo/a.ts", "C:\\repo\\a.ts"],
  ["/c", "C:\\"],
  ["/c/", "C:\\"],
];
const OTHER_PATHS = ["/tmp/a.ts", "/mnt/data/a.ts", "//c/share/a.ts", "/c/repo\\a.ts", "c/a.ts", "./c/a.ts", "C:/repo/a.ts", "~/a.ts", "file:///c/a.ts", ""];

describe("a shell's drive path on Windows", () => {
  it.each(DRIVE_PATHS)("%s is %s", (written, native) => {
    expect(nativeDrivePath(written, "win32")).toBe(native);
  });

  it.each(OTHER_PATHS)("%j stays as written", (path) => {
    expect(nativeDrivePath(path, "win32")).toBe(path);
  });

  it("is what the selected Pi host makes of it", async () => {
    // Pi doesn't export its rule, so the copy is held to the host's own file.
    const { normalizeWindowsShellPath } = await import(pathToFileURL(join(selectCompatHost().host, "dist/utils/paths.js")).href);
    for (const path of [...DRIVE_PATHS.map(([written]) => written), ...OTHER_PATHS]) {
      expect(nativeDrivePath(path, "win32"), path).toBe(normalizeWindowsShellPath(path));
    }
  });
});

it.skipIf(process.platform === "win32").each([
  ["/c/repo/a.ts", "/c/repo/a.ts"],
  ["/mnt/c/repo/a.ts", "/mnt/c/repo/a.ts"],
  ["~\\a.ts", "/work/~\\a.ts"],
])("off Windows %s is used as written", (path, resolved) => {
  expect(resolveToCwd(path, "/work")).toBe(resolved);
});
