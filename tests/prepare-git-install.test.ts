import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A fresh git clone as `npm install` leaves it before `prepare`: the sources and the packages, no dist/. */
function clone(): string {
  const dir = mkdtempSync(join(tmpdir(), "prepare-"));
  dirs.push(dir);
  for (const path of ["package.json", "tsconfig.json", "index.ts", "src", "scripts/build.mjs"]) {
    cpSync(path, join(dir, path), { recursive: true });
  }
  symlinkSync(resolve("node_modules"), join(dir, "node_modules"), "junction");
  return dir;
}

function prepare(cwd: string) {
  return spawnSync("npm run prepare", { cwd, encoding: "utf8", shell: true });
}

// Pi loads an installed package only from its manifest entry and says nothing when it is missing (#376).
describe("npm run prepare in a fresh clone", () => {
  it("builds the manifest's entry", () => {
    const dir = clone();
    const run = prepare(dir);
    expect(run.status, run.stderr).toBe(0);
    expect(existsSync(join(dir, "dist/index.js"))).toBe(true);
  }, 60_000);

  it("fails the install when the build fails", () => {
    const dir = clone();
    writeFileSync(join(dir, "index.ts"), 'import "./src/missing.js";\n');
    const run = prepare(dir);
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain("[pi-hashline-readmap] build failed:");
    expect(existsSync(join(dir, "dist"))).toBe(false);
  }, 60_000);
});
