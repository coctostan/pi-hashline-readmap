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

const codes = [...source.slice(from, to).matchAll(/code: "(E\d{3})"/g)].map((match) => match[1]);
const listed = [...source.slice(to).matchAll(/^  "(E\d{3})",$/gm)].map((match) => match[1]);
for (const code of listed) if (!codes.includes(code)) throw new Error(`${PATH}: a list names ${code}, which no error has`);

const retired = JSON.parse(readFileSync("src/retired-codes.json", "utf8"));
let last = Math.max(...[...retired, ...codes].map((code) => Number(code.slice(1))));
const numbered = sorted.map((line) => line.replace("code: null", () => `code: "E${String(++last).padStart(3, "0")}"`));

writeFileSync(PATH, source.slice(0, from) + numbered.join("\n") + source.slice(to));
console.log(`numbered and sorted ${PATH}`);
