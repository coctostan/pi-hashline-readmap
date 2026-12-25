/** Format a file in place: two spaces for each tab of indent, and a list of three or more items one item a line. */
import { readFileSync, writeFileSync } from "node:fs";

const [path] = process.argv.slice(2);
const lines = readFileSync(path, "utf8").split("\n").flatMap((line) => {
  const spaced = line.replace(/^\t+/, (tabs) => "  ".repeat(tabs.length));
  const list = /^( *)(.*)\[(.+)\],$/.exec(spaced);
  const items = list?.[3].split(", ") ?? [];
  if (items.length < 3) return [spaced];
  const [, indent, key] = list;
  return [`${indent}${key}[`, ...items.map((item) => `${indent}  ${item},`), `${indent}],`];
});
writeFileSync(path, lines.join("\n"));
console.log(`formatted ${path}`);
