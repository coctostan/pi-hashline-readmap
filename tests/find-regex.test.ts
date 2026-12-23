import { describe, it, expect, vi, afterEach } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isFdAvailable, _testable } from "../src/find.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = resolve(__dirname, "fixtures/find-basic");
const _originalIsFdAvailable = isFdAvailable;

/** Puts an fd on PATH that notes its arguments and runs `body`, so no installed fd is needed. */
let fakeFdDir: string | undefined;
function installFakeFd(body: string): () => string[] {
  const dir = fakeFdDir ??= mkdtempSync(join(tmpdir(), "find-fake-fd-"));
  writeFileSync(join(dir, "fd"), `#!/bin/sh\nprintf '%s\\n' "$@" > '${dir}/args'\n${body}\n`, { mode: 0o755 });
  vi.stubEnv("PATH", `${dir}${delimiter}${process.env.PATH}`);
  _testable.isFdAvailable = () => true;
  return () => readFileSync(join(dir, "args"), "utf8").split("\n");
}
const listing = (...names: string[]) => `cat <<'EOF'\n${names.join("\n")}\nEOF`;

async function getFindTool() {
  const { registerFindTool } = await import("../src/find.js");
  let captured: any = null;
  const mockPi = { registerTool(def: any) { captured = def; } };
  registerFindTool(mockPi as any);
  if (!captured) throw new Error("find tool was not registered");
  return captured;
}

describe("find regex (fallback)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    _testable.isFdAvailable = _originalIsFdAvailable;
  });

  it("matches a JavaScript regex against entry basenames", async () => {
    _testable.isFdAvailable = () => false;
    const tool = await getFindTool();

    const result = await tool.execute(
      "tc",
      { pattern: "(app|helper)\\.ts$", regex: true },
      new AbortController().signal,
      undefined,
      { cwd: fixturesDir },
    );

    const paths = result.details?.ptcValue.entries.map((e: any) => e.path);
    expect(paths).toContain("src/app.ts");
    expect(paths).toContain("src/utils/helper.ts");
    expect(paths).not.toContain("README.md");
  });

  it("applies ^ and $ to the basename rather than the full relative path", async () => {
    _testable.isFdAvailable = () => false;
    const tool = await getFindTool();

    const result = await tool.execute(
      "tc",
      { pattern: "^app\\.ts$", regex: true },
      new AbortController().signal,
      undefined,
      { cwd: fixturesDir },
    );

    const paths = result.details?.ptcValue.entries.map((e: any) => e.path);
    expect(paths).toEqual(["src/app.ts"]);
  });
});


describe.skipIf(process.platform === "win32")("find regex by fd", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    _testable.isFdAvailable = _originalIsFdAvailable;
    if (fakeFdDir) rmSync(fakeFdDir, { recursive: true, force: true });
    fakeFdDir = undefined;
  });

  const find = async (pattern: string, type?: "dir" | "any") => {
    const result = await (await getFindTool()).execute("tc", { pattern, regex: true, type }, new AbortController().signal, undefined, { cwd: fixturesDir });
    return result.details.ptcValue.entries;
  };

  it("finds what it finds without fd", async () => {
    installFakeFd(listing("./README.md", "./.hidden-file", "./docs/guide.md", "./src/app.ts", "./src/utils/helper.ts"));
    const withFd = await find("(app|helper)\\.ts$");
    _testable.isFdAvailable = () => false;
    expect(withFd).toEqual(await find("(app|helper)\\.ts$"));
    expect(withFd).toHaveLength(2);
  });

  it("matches the JavaScript regex itself rather than passing it to fd", async () => {
    const args = installFakeFd(listing("./src/app.ts"));
    await find("^app");
    expect(args()).toContain("--hidden");
    expect(args()).not.toContain("--regex");
    expect(args()).not.toContain("^app");
  });

  it("tells a folder from a file", async () => {
    installFakeFd(listing("./src/", "./src/app.ts"));
    expect(await find(".", "any")).toEqual([{ path: "src", type: "dir" }, { path: "src/app.ts", type: "file" }]);
    // An older fd prints a folder without its slash.
    installFakeFd(listing("./src"));
    expect(await find(".", "dir")).toEqual([{ path: "src", type: "dir" }]);
  });

  it("finds a match listed after more than 10 MiB of other files", async () => {
    installFakeFd(`yes ./src/deep/other.md | head -n 600000\n${listing("./src/app.ts")}`);
    expect(await find("^app")).toEqual([{ path: "src/app.ts", type: "file" }]);
  });

  it("fails rather than answer from a listing cut short", async () => {
    installFakeFd(`${listing("./src/app.ts")}\nkill -9 $$`);
    await expect(find("^app")).rejects.toThrow("SIGKILL");
  });

  it("reports an fd that fails before listing anything", async () => {
    installFakeFd("echo 'bad config' >&2; exit 1");
    await expect(find("^app")).rejects.toThrow("bad config");
  });

  it("finds a name that begins with two dots, but nothing outside the folder", async () => {
    installFakeFd(listing("./..cache/in.ts", "./..\\outside.ts"));
    expect(await find("\\.ts$")).toEqual([{ path: "..cache/in.ts", type: "file" }]);
  });

  it.each([["a carriage return", "\r"], ["a line separator", "\u2028"], ["a paragraph separator", "\u2029"]])("keeps a name whole that holds %s", async (_label, character) => {
    installFakeFd(listing(`./prefix${character}a.ts`));
    expect(await find("^a\\.ts$")).toEqual([]);
    expect(await find("^prefix")).toEqual([{ path: `prefix${character}a.ts`, type: "file" }]);
    installFakeFd(listing(`./a.ts${character}`));
    expect(await find("^a\\.ts$")).toEqual([]);
    expect(await find("^a")).toEqual([{ path: `a.ts${character}`, type: "file" }]);
  });

  it("joins a name fd prints in two parts, and keeps a last one with no newline", async () => {
    installFakeFd("printf './caf\\303'; sleep 0.2; printf '\\251.ts\\n./last.ts'");
    expect(await find("\\.ts$")).toEqual([{ path: "café.ts", type: "file" }, { path: "last.ts", type: "file" }]);
  });
});


describe("find regex invalid input", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    _testable.isFdAvailable = _originalIsFdAvailable;
  });

  it("returns a tool error naming pattern/regex and the offending value", async () => {
    const badPattern = "(unterminated";
    _testable.isFdAvailable = () => false;
    const tool = await getFindTool();
    const result = await tool.execute(
      "tc",
      { pattern: badPattern, regex: true },
      new AbortController().signal,
      undefined,
      { cwd: fixturesDir },
    );
    expect(result.isError).toBe(true);
    const msg = result.content?.[0]?.text ?? "";
    expect(msg).toMatch(/pattern/i);
    expect(msg).toMatch(/regex/i);
    expect(msg).toContain(badPattern);
    expect(result.details?.ptcValue).toMatchObject({
      tool: "find",
      ok: false,
      error: { code: "invalid-params-combo", message: msg },
    });
  });
});
