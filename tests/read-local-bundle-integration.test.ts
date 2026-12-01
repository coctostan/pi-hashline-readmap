import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { computeLineHash, ensureHashInit, escapeControlCharsForDisplay } from "../src/hashline.js";
import { clearMapCache } from "../src/map-cache.js";
import { registerReadTool } from "../src/read.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = resolve(__dirname, "fixtures");

async function getReadTool() {
  let capturedTool: any = null;
  registerReadTool({ registerTool(def: any) { capturedTool = def; } } as any);
  if (!capturedTool) throw new Error("read tool was not registered");
  return capturedTool;
}

async function callReadTool(params: { path: string; symbol?: string; bundle?: "local"; map?: boolean; offset?: number; limit?: number; }) {
  const tool = await getReadTool();
  return tool.execute("test-call", params, new AbortController().signal, () => {}, { cwd: process.cwd() });
}

function getTextContent(result: any): string {
  return result.content?.find((c: any) => c.type === "text")?.text ?? "";
}

function writeFixture(name: string, content: string): string {
  const dir = mkdtempSync(resolve(tmpdir(), "pi-read-bundle-"));
  const filePath = resolve(dir, name);
  writeFileSync(filePath, content, "utf-8");
  return filePath;
}

describe("read bundle=local integration", () => {
  beforeAll(async () => { await ensureHashInit(); });
  beforeEach(() => { clearMapCache(); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("renders requested symbol plus local support", async () => {
    const sourceLines = [
      "function helperOne() {", "  return 1;", "}", "",
      "function helperTwo(value: number) {", "  return value * 2;", "}", "",
      "export function target() {", "  const value = helperOne();", "  return helperTwo(value);", "}",
    ];
    const filePath = writeFixture("local-bundle.ts", sourceLines.join("\n"));
    const result = await callReadTool({ path: filePath, symbol: "target", bundle: "local" });
    const text = getTextContent(result);
    const ptc = result.details?.ptcValue;

    expect(text).toBe([
      "[Symbol: target (function), lines 9-12 of 12]", "", "## Requested symbol",
      ...sourceLines.slice(8, 12).map((raw, index) => {
        const lineNumber = index + 9;
        return `${lineNumber}:${computeLineHash(lineNumber, raw)}|${escapeControlCharsForDisplay(raw)}`;
      }),
      "", "## Local support",
      ...sourceLines.slice(0, 3).map((raw, index) => {
        const lineNumber = index + 1;
        return `${lineNumber}:${computeLineHash(lineNumber, raw)}|${escapeControlCharsForDisplay(raw)}`;
      }),
      ...sourceLines.slice(4, 7).map((raw, index) => {
        const lineNumber = index + 5;
        return `${lineNumber}:${computeLineHash(lineNumber, raw)}|${escapeControlCharsForDisplay(raw)}`;
      }),
    ].join("\n"));

    expect(ptc.symbol).toEqual({ query: "target", name: "target", kind: "function", parentName: undefined, startLine: 9, endLine: 12, tier: "exact" });
    expect(ptc.bundle).toEqual({
      mode: "local",
      applied: true,
      localSupport: [
        {
          name: "helperOne", kind: "function", startLine: 1, endLine: 3,
          lineAnchors: sourceLines.slice(0, 3).map((raw, index) => `${index + 1}:${computeLineHash(index + 1, raw)}`),
        },
        {
          name: "helperTwo", kind: "function", startLine: 5, endLine: 7,
          lineAnchors: sourceLines.slice(4, 7).map((raw, index) => `${index + 5}:${computeLineHash(index + 5, raw)}`),
        },
      ],
      warnings: [],
    });
  });

  it("bundles unique support and names an ambiguous method name it skipped", async () => {
    const sourceLines = [
      "interface Shape {", "  area(): number;", "}", "",
      "class Circle implements Shape {", "  constructor(private r: number) {}",
      "  area(): number {", "    return Math.PI * this.r * this.r;", "  }",
      "  scale(k: number): Circle {", "    return new Circle(this.r * k);", "  }", "}", "",
      "class Square implements Shape {", "  constructor(private side: number) {}",
      "  area(): number {", "    return this.side * this.side;", "  }", "}", "",
      "export function describe(s: Shape): string {", "  return `area ${s.area()}`;", "}",
    ];
    const filePath = writeFixture("shapes.ts", sourceLines.join("\n"));
    const result = await callReadTool({ path: filePath, symbol: "describe", bundle: "local" });
    const text = getTextContent(result);
    const ptc = result.details?.ptcValue;
    const anchored = (from: number, to: number) => sourceLines.slice(from - 1, to).map((raw, index) => {
      const lineNumber = from + index;
      return `${lineNumber}:${computeLineHash(lineNumber, raw)}|${escapeControlCharsForDisplay(raw)}`;
    });

    expect(ptc.bundle.applied).toBe(true);
    expect(ptc.bundle.localSupport.map((item: any) => [item.name, item.startLine, item.endLine])).toEqual([["Shape", 1, 3]]);
    expect(ptc.bundle.warnings).toHaveLength(1);
    expect(ptc.bundle.warnings[0].code).toBe("bundle-ambiguous-names");
    expect(ptc.bundle.warnings[0].message).toContain("area");
    expect(ptc.warnings).toContainEqual(ptc.bundle.warnings[0]);
    expect(text).toBe([
      ptc.bundle.warnings[0].message, "",
      "[Symbol: describe (function), lines 22-24 of 24]", "", "## Requested symbol",
      ...anchored(22, 24),
      "", "## Local support",
      ...anchored(1, 3),
    ].join("\n"));
  });

  it("bundles the type aliases and enums a symbol names and leaves out a class", async () => {
    const sourceLines = [
      "type Id = string;", "",
      "enum Color {", "  Red,", "  Blue,", "}", "",
      "class Point {", "  constructor(public x: number, public y: number) {}", "}", "",
      "export function paint(id: Id, c: Color, p: Point): string {", "  return `${id} ${c} ${p.x}`;", "}",
    ];
    const filePath = writeFixture("paint.ts", sourceLines.join("\n"));
    const result = await callReadTool({ path: filePath, symbol: "paint", bundle: "local" });
    const text = getTextContent(result);
    const ptc = result.details?.ptcValue;
    const anchored = (from: number, to: number) => sourceLines.slice(from - 1, to).map((raw, index) => {
      const lineNumber = from + index;
      return `${lineNumber}:${computeLineHash(lineNumber, raw)}|${escapeControlCharsForDisplay(raw)}`;
    });

    expect(ptc.bundle.applied).toBe(true);
    expect(ptc.bundle.localSupport.map((item: any) => [item.name, item.kind, item.startLine, item.endLine])).toEqual([
      ["Id", "type", 1, 1],
      ["Color", "enum", 3, 6],
    ]);
    expect(ptc.bundle.warnings).toEqual([]);
    expect(text).toBe([
      "[Symbol: paint (function), lines 12-14 of 14]", "", "## Requested symbol",
      ...anchored(12, 14),
      "", "## Local support",
      ...anchored(1, 1),
      ...anchored(3, 6),
    ].join("\n"));
  });

  it("says so when a bundle finds no local support", async () => {
    const sourceLines = [
      "export function lonely(n: number) {", "  return n + 1;", "}",
    ];
    const filePath = writeFixture("lonely.ts", sourceLines.join("\n"));
    const result = await callReadTool({ path: filePath, symbol: "lonely", bundle: "local" });
    const text = getTextContent(result);
    const ptc = result.details?.ptcValue;

    expect(ptc.bundle).toEqual({ mode: "local", applied: true, localSupport: [], warnings: [] });
    expect(text).toBe([
      "[Symbol: lonely (function), lines 1-3 of 3]", "", "## Requested symbol",
      ...sourceLines.map((raw, index) => `${index + 1}:${computeLineHash(index + 1, raw)}|${escapeControlCharsForDisplay(raw)}`),
      "", "## Local support", "[No local support found]",
    ].join("\n"));
  });

  it("falls back with warnings when symbol mapping is unavailable", async () => {
    const mapCacheModule = await import("../src/map-cache.js");
    vi.spyOn(mapCacheModule, "getOrGenerateMap").mockResolvedValue(null);

    const filePath = resolve(fixturesDir, "plain.txt");
    const result = await callReadTool({ path: filePath, symbol: "anything", bundle: "local" });
    const text = getTextContent(result);
    const ptc = result.details?.ptcValue;

    expect(text).toContain("[Warning: local bundle unavailable because symbol mapping is not available for .txt files — showing plain symbol read]");
    expect(text).toContain("[Warning: symbol lookup not available for .txt files — showing full file]");
    expect(ptc.bundle).toEqual({
      mode: "local",
      applied: false,
      localSupport: [],
      warnings: [{ code: "bundle-unmappable", message: "[Warning: local bundle unavailable because symbol mapping is not available for .txt files — showing plain symbol read]" }],
    });
  });
});
