// The checkout's tools as the selected Pi host loads them, beside the host's own, run on throwaway trees.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, expect } from "vitest";
import { selectCompatHost } from "../../scripts/pi-compat-host.mjs";

const base = realpathSync(mkdtempSync(join(tmpdir(), "pi-host-tools-")));
export let host: any;
export let ours: Map<string, { definition: any }>;
let trees = 0;

beforeAll(async () => {
  host = await import(pathToFileURL(join(selectCompatHost().host, "dist/index.js")).href);
  const cwd = join(base, "load");
  const agentDir = join(base, "agent");
  mkdirSync(cwd);
  mkdirSync(agentDir);
  // The checkout's source explicitly: a repo dist/ must not be tested instead.
  const loaded = await host.discoverAndLoadExtensions([resolve(process.cwd(), "index.ts")], cwd, agentDir);
  expect(loaded.errors).toEqual([]);
  ours = loaded.extensions[0].tools;
}, 60_000);
afterAll(() => rmSync(base, { recursive: true, force: true }));

export function tree(files: Record<string, string>): string {
  const cwd = join(base, `tree-${trees++}`);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(cwd, name)), { recursive: true });
    writeFileSync(join(cwd, name), content);
  }
  return cwd;
}

/** Every file under `cwd` by its path from there, written with `/`. */
export function filesIn(cwd: string): Record<string, string> {
  return Object.fromEntries(readdirSync(cwd, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((path) => [relative(cwd, path).split(sep).join("/"), readFileSync(path, "utf8")]));
}

export const textOf = (result: any): string => result.content.map((item: any) => item.text ?? "").join("\n");
export const signal = () => new AbortController().signal;

export async function runOurs(name: string, params: object, cwd: string): Promise<any> {
  const result = await ours.get(name)!.definition.execute("ours", params, signal(), undefined, { cwd });
  expect(result.isError, textOf(result)).not.toBe(true);
  return result;
}

export async function runPi(name: "Read" | "Write" | "Edit" | "Ls" | "Find" | "Grep", params: object, cwd: string): Promise<any> {
  return host[`create${name}ToolDefinition`](cwd).execute("pi", params, signal(), undefined, { cwd });
}
