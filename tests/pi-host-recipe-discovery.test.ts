import assert from "node:assert/strict";
import { it } from "vitest";
import { jsonOf, recipe, runProgram } from "./helpers/codemode-recipes.js";

// Mode `only` lists the active direct tools; deferred `ls` and `find` stay unnamed (Pi's createCodemodeSection).
const SECTION_TOOLS = ["read", "edit", "grep", "ast_search", "write", "bash", "nu"];

it("retains hidden safety guidelines in the codemode section and describeTool", () => {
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
  assert.ok(value.names.includes("read"));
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
