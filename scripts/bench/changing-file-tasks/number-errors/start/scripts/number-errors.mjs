/** Give each error in src/errors.mjs that has no code the next one never used, then sort the errors by name. */
import { readFileSync, writeFileSync } from "node:fs";

const PATH = "src/errors.mjs";
const START = "export const ERRORS = [\n";
const source = readFileSync(PATH, "utf8");
const from = source.indexOf(START) + START.length;
const to = source.indexOf("\n];", from);
const lines = source.slice(from, to).split("\n");

const nameOf = (line) => {
  const name = /^  \{ code: (?:"E\d{3}"|null), name: "(\w+)", message: ".*" \},$/.exec(line)?.[1];
  if (!name) throw new Error(`${PATH}: not an error on one line: ${line}`);
  return name;
};
const sorted = lines.toSorted((a, b) => (nameOf(a) < nameOf(b) ? -1 : 1));

const retired = JSON.parse(readFileSync("src/retired-codes.json", "utf8"));
const used = [...retired, ...lines.flatMap((line) => /code: "(E\d{3})"/.exec(line)?.[1] ?? [])];
let last = Math.max(...used.map((code) => Number(code.slice(1))));
const numbered = sorted.map((line) => line.replace("code: null", () => `code: "E${String(++last).padStart(3, "0")}"`));

writeFileSync(PATH, source.slice(0, from) + numbered.join("\n") + source.slice(to));
console.log(`numbered and sorted ${PATH}`);
