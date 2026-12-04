// pi-codegraph's CI clones this repo at `main`, imports `src/hashline.ts` by path and compares its
// line hashes with its own (handoff codegraph:space/handoffs/2026-11-02-codegraph-ci-checks-hashline.md).
// The vectors are pi-codegraph's golden lines (test/output-hashline-compat.test.ts) plus the drive line
// from AGENTS.md § Prove.
import { beforeAll, describe, expect, it } from "vitest";
import * as hashline from "../src/hashline.ts";

const HANDOFF =
	"pi-codegraph's CI checks this; a deliberate change needs a handoff to pi-codegraph so both hashes move together";

const GOLDEN: ReadonlyArray<[line: string, hash: string]> = [
	["export function foo() {}", "cef"],
	["  return 1;", "a85"],
	["  return 1;\r", "a85"],
	["", "d05"],
	["export function alpha() {", "1df"],
];

describe("line hash contract pi-codegraph's CI checks", () => {
	beforeAll(async () => {
		await hashline.ensureHashInit?.();
	});

	it("exports ensureHashInit and computeLineHash from src/hashline.ts", () => {
		expect(typeof hashline.ensureHashInit, `ensureHashInit: ${HANDOFF}`).toBe("function");
		expect(typeof hashline.computeLineHash, `computeLineHash: ${HANDOFF}`).toBe("function");
	});

	it.each(GOLDEN)("hashes %j to %s", (line, hash) => {
		expect(hashline.computeLineHash(1, line), `${JSON.stringify(line)}: ${HANDOFF}`).toBe(hash);
	});
});
