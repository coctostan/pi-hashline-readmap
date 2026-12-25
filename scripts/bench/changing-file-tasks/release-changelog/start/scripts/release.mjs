/** Release what CHANGELOG.md lists as unreleased: node scripts/release.mjs <version> <date> */
import { readFileSync, writeFileSync } from "node:fs";

const [version, date] = process.argv.slice(2);
if (!version || !date) throw new Error("usage: node scripts/release.mjs <version> <date>");

const changelog = readFileSync("CHANGELOG.md", "utf8");
if (changelog.includes(`## ${version} (`)) throw new Error(`${version} is already released`);

const next = ["## Unreleased", "### Added", "### Changed", "### Fixed", `## ${version} (${date})`].join("\n\n");
writeFileSync("CHANGELOG.md", changelog.replace("## Unreleased", next));
console.log(`released ${version}`);
