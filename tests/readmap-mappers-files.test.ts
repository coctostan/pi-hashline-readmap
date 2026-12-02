import { describe, it, expect } from "vitest"; // AC11
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { markdownMapper, MAPPER_VERSION as MARKDOWN_VERSION } from "../src/readmap/mappers/markdown.js";
import type { FileSymbol } from "../src/readmap/types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

describe("required read-map mapper files (AC11)", () => {
  const required = [
    "typescript.ts",
    "python.ts",
    "go.ts",
    "gdscript.ts",
    "rust.ts",
    "json.ts",
    "markdown.ts",
    "fallback.ts"
  ];

  for (const mapper of required) {
    it(`src/readmap/mappers/${mapper} exists`, () => {
      expect(existsSync(resolve(root, `src/readmap/mappers/${mapper}`))).toBe(true);
    });
  }
});

describe("markdown mapper sections", () => {
  const guide = [
    "# Guide", // 1
    "",
    "## Install", // 3
    "",
    "## Usage", // 5
    "",
    "Intro.",
    "",
    "### Basic", // 9
    "",
    "```sh",
    "# not a heading",
    "```",
    "",
    "### Advanced", // 15
    "Last line.", // 16
  ].join("\n");

  const ranges = (symbols: FileSymbol[]): Array<[string, number, number]> =>
    symbols.flatMap((s) => [[s.name, s.startLine, s.endLine] as [string, number, number], ...ranges(s.children ?? [])]);

  const mapRanges = async (text: string) => {
    const dir = mkdtempSync(join(tmpdir(), "md-sections-"));
    try {
      const path = join(dir, "guide.md");
      writeFileSync(path, text);
      return ranges((await markdownMapper(path))!.symbols);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it("runs a section through its subsections to the next heading at its level", async () => {
    expect(await mapRanges(guide)).toEqual([
      ["Guide", 1, 16],
      ["Install", 3, 4],
      ["Usage", 5, 16],
      ["Basic", 9, 14],
      ["Advanced", 15, 16],
    ]);
  });

  it("ends a section before the next higher-level heading", async () => {
    expect(await mapRanges("# Guide\n## Usage\n### Basic\n## Next\nbody")).toEqual([
      ["Guide", 1, 5],
      ["Usage", 2, 3],
      ["Basic", 3, 3],
      ["Next", 4, 5],
    ]);
  });

  it("is version 2, so cached maps with the old ranges are dropped", () => {
    expect(MARKDOWN_VERSION).toBe(2);
  });
});
