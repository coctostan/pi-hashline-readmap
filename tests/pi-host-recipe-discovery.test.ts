import assert from "node:assert/strict";
import { it } from "vitest";
import { jsonOf, recipe, runProgram } from "./helpers/codemode-recipes.js";
import { NUMERIC_HINTS } from "./helpers/tool-contract-pins.js";
import { isSgAvailable } from "../src/sg.js";

// Mode `only` lists the active direct tools; deferred `ls` and `find` stay unnamed (Pi's createCodemodeSection).
const SECTION_TOOLS = ["read", "edit", "grep", "ast_search", "write", "bash", "nu"];

it("runs the api() discovery recipe and keeps hidden safety guidelines in the codemode section and describeTool", () => {
  const report = runProgram({
    mode: "only",
    steps: [{ code: recipe("discovery") + String.raw`
      const edit = await describeTool("edit");
      const write = await describeTool("write");
      if (!edit.includes("fresh LINE:HASH")) throw new Error("Hidden edit lost anchor guidance");
      if (!write.includes("small changes")) throw new Error("Hidden write lost edit preference");
      const entry = ALL_TOOLS.find(tool => tool.name === "read");
      if (!entry.description.includes("never print base64")) throw new Error("ALL_TOOLS lost image safety");
    ` }],
  });
  assert.equal(report.loadout.inlineBudget, 0);
  for (const name of SECTION_TOOLS) {
    assert.ok(report.loadout.section.includes("### `" + name + "`"), name + " omitted from the codemode section");
  }
  for (const name of ["ls", "find"]) {
    assert.ok(!report.loadout.section.includes("### `" + name + "`"), name + " is deferred, not listed");
  }
  // Pi names a listed tool it shows no declaration for on this line, so none is named at all.
  assert.ok(!report.loadout.section.includes("Tools scripts can call:"), report.loadout.section);
  // Mode `only` moves the declarations into the section, so the declaration cost counts it.
  assert.ok(report.loadout.declarationBytes > Buffer.byteLength(report.loadout.section), "section left out of declarationBytes");
  assert.match(report.loadout.section, /fresh LINE:HASH/);
  assert.match(report.loadout.section, /small changes/);
  assert.match(report.loadout.section, /never print base64/);
  const value = jsonOf(report);
  assert.match(value.read, /tools\.read\(args: /);
  assert.match(value.listing, /^\/\/ best matches[^\n]*\n(\/\/[^\n]*\n)*tools\.ls\(/);
  assert.match(value.read, /strictSymbol/);
  assert.match(value.read, /mimeType/);
  assert.match(value.read, /never print base64/);
}, 130_000);


it("keeps every contract hint in the codemode section or, for deferred tools, describeTool", () => {
  const hints = {
    section: [
      "Positive 1-indexed int or base-10 string; symbol wins",
      "Positive int or obvious base-10 numeric string",
      "0-based char offset into one line; needs offset",
      "Chars per line; default 500, max 10000",
      "Non-negative int or obvious base-10 numeric string",
      "Non-negative int/base-10 string; requires scope: symbol",
    ],
    find: ["From the cwd, absolute outside it; pass to read/edit as-is."],
    ls: [
      "Entry basename; join to the returned path before read/edit.",
      "Resolved absolute directory; join with entries[].name before read/edit.",
    ],
  };
  const report = runProgram({ mode: "only", steps: [{
    code: 'text({ find: await describeTool("find"), ls: await describeTool("ls") });',
  }] });
  assert.equal(report.loadout.inlineBudget, 0);
  const described = jsonOf(report);
  for (const hint of hints.section) assert.ok(report.loadout.section.includes(hint), "Codemode section hint missing: " + hint);
  for (const name of ["find", "ls"] as const) {
    for (const hint of hints[name]) assert.ok(described[name].includes(hint), name + " describeTool hint missing: " + hint);
  }
}, 130_000);

const HASHLINE_TOOLS = ["read", "edit", "grep", "ast_search", "write", "bash", "nu", "ls", "find"];

it("api() answers every Hashline tool whole, deferred ls and find by name and by query", () => {
  const report = runProgram({ mode: "only", steps: [{ code: String.raw`
    const out = {};
    for (const name of ${JSON.stringify(HASHLINE_TOOLS)}) out[name] = await api(name);
    out.lsQuery = await api({ query: "list directory entries" });
    out.findQuery = await api({ query: "find files by glob" });
    text(JSON.stringify(out));
  ` }] });
  const answers = jsonOf(report);
  for (const name of HASHLINE_TOOLS) {
    assert.ok(answers[name].includes("tools." + name + "(args: "), name + " missing from api(): " + answers[name]);
    // Pi marks text it cut short with "…".
    assert.ok(!answers[name].includes("…"), name + " clipped by api(): " + answers[name]);
  }
  for (const [name, param, hint] of NUMERIC_HINTS) {
    const rendered = param + "?: number | string /* " + hint + " */";
    assert.ok(answers[name].includes(rendered), name + " api() hint missing: " + rendered);
  }
  // Every guideline each tool registers, in order, each its own comment line.
  const guidelines: Record<string, string[]> = {
    read: [
      "Read files/images, ranges, symbols, edit anchors.",
      "Read images as attachments; OCR only if needed.",
      "Project read fields; image() forwards images; never print base64.",
    ],
    edit: [
      "Edit existing files with fresh LINE:HASH.",
      "Edit: copy_lines/move_lines; replace only if anchors fail.",
      "Serialize same-file edits; reacquire anchors after mutations.",
    ],
    grep: [
      "Grep text for edit-ready anchors.",
      // index.ts registers this guideline by whether ast-grep runs here.
      isSgAvailable()
        ? "Use grep summary for counts; use ast_search for structural code patterns."
        : "Use grep summary for counts; install ast-grep to enable ast_search.",
      "Check grep completeness and omittedMatches before exhaustive claims.",
    ],
    ast_search: ["Use ast_search for AST patterns."],
    write: [
      "Write new files or intentionally overwrite whole files.",
      "Use edit, not write, for small changes.",
    ],
    bash: [
      "Use bash for tests, builds, git, package managers, external CLIs, and listing files.",
      "Do not use bash cat/head/tail/grep/rg/sed/awk for repo files.",
      "Use read/grep/edit/write for repo file reads, searches and edits.",
    ],
    nu: ["Deprecated nu: prefer read/grep/ast_search and codemode; use bash for CLIs and file listing."],
    ls: ["Ls one directory; optional glob.", "Join ls result.path with entries[].name before read/edit."],
    find: [
      "Find files recursively by glob.",
      "Pass find entries to read/edit as-is: cwd-relative, absolute outside the cwd.",
    ],
  };
  for (const name of HASHLINE_TOOLS) {
    const shown = answers[name].split("\n").filter((line: string) => line.startsWith("// - "));
    assert.deepEqual(shown, guidelines[name].map((line) => "// - " + line), name + " api() guidelines");
  }
  // Output field notes, which api() renders without a final period.
  const fields: Record<string, string[]> = {
    find: ["path: string /* From the cwd, absolute outside it; pass to read/edit as-is */"],
    ls: ["name: string /* Entry basename; join to the returned path before read/edit */",
      "path: string /* Resolved absolute directory; join with entries[].name before read/edit */"],
  };
  for (const [name, expected] of Object.entries(fields)) {
    for (const line of expected) assert.ok(answers[name].includes(line), name + " api() line missing: " + line);
  }
  assert.match(answers.lsQuery, /^\/\/ best matches[^\n]*\n(\/\/[^\n]*\n)*tools\.ls\(/);
  assert.match(answers.findQuery, /^\/\/ best matches[^\n]*\n(\/\/[^\n]*\n)*tools\.find\(/);
}, 130_000);

it("keeps searchTools and describeTool answering for scripts written against them", () => {
  const report = runProgram({ mode: "only", steps: [{
    code: 'text({ search: await searchTools("list directory"), find: await describeTool("find"), unknown: await describeTool("nope") ?? null });',
  }] });
  const value = jsonOf(report);
  assert.equal(value.search[0].name, "ls");
  assert.match(value.search[0].description, /Join ls result\.path with entries\[\]\.name/);
  assert.match(value.find, /declare const tools: \{ find\(args/);
  assert.equal(value.unknown, null);
}, 130_000);
