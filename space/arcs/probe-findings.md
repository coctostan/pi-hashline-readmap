---
status: active
---
# The tool probe's findings are fixed

A hands-on test of every tool, run directly and from codemode scripts on 2026-11-29, found that some failures crash a script that asked to get them back as values, that reading a function "with its local context" gives up on ordinary code, and that a few outputs name things wrongly. This arc fixes those, so scripts can handle every failure the tools can name and readers see the right sections and paths.

## Destination
On the locked Pi 1.7.0 host, `edit` and `grep` return each failure the probe found as a coded value under `errorMode: "value"`, `read`'s `bundle: "local"` survives a name it can't pin down and carries the types a symbol uses, a markdown section spans its subsections, `ast_search` and `write` text name a file outside the cwd by its absolute path, and 0.30.0 ships it.

## Done when
- [ ] Under `errorMode: "value"`, a malformed `edit` anchor resolves as `{ ok: false, error: { code: "invalid-anchor" } }` and writes nothing: a bare alphanumeric hash (`"abc"`), line 0 (`"0:abc"`), prose (`"after line two"`), in `set_line`, `insert_after`, `replace_lines` and `copy_lines`. A `grep` on a missing path resolves as `path-not-found`, and a pattern or glob ripgrep can't parse as `invalid-params-combo`, its message still ending in the `literal: true` hint. Without value mode, each call fails with the message it has today — verified by `tests/codemode-error-values.test.ts` (new cases) and a case in `tests/pi-host-codemode-boundaries.test.ts` through the real executor (ran at shape: a throwaway vitest file on that harness, all 8 inputs rejected instead of resolving: `Invalid line reference "abc"`, `Line 0 does not exist`, `Invalid line reference "after line two"`, `"x"`, `"q"`, `Path not found: …/nope`, `rg: regex parse error`, `rg: error parsing glob '{['`)
- [ ] `read` with `symbol: "describe"` and `bundle: "local"` on a file where `describe(s: Shape)` calls `s.area()`, and two classes each define `area`, returns `Shape`'s interface as local support and a note naming `area` as ambiguous. When a bundle finds no support, its text says so in place of an empty `## Local support` heading — verified by `tests/read-local-bundle-integration.test.ts` (new cases) (ran at shape: `describe` got `[Warning: local bundle context could not be determined …]` and no bundle; `Circle.scale`'s text ended with an empty `## Local support`)
- [ ] A markdown heading's symbol range runs to the line before the next heading at its level or higher, so `## Usage` with `### Basic` and `### Advanced` under it, ending the file, reads to the last line; the markdown mapper's `MAPPER_VERSION` is 2 — verified by `tests/readmap-mappers-files.test.ts` (new case) (ran at shape: `read` of symbol `Usage` in a 16-line guide gave `range.endLine` 8, the line before `### Basic`)
- [ ] `ast_search` and `write` text name a file outside the cwd by its absolute path and one inside by its cwd-relative path, as `grep` does — verified by `tests/sg-output.test.ts` and `tests/write-truncation.test.ts` (new cases) (ran at shape: `--- ../shape-out-otPNi5/a.ts ---` and `Wrote ../shape-out-iOz5IZ/big.txt (2100 lines, …)`)
- [ ] Nothing else changes: `npm test && npm run typecheck && npm run typecheck:pi-host` pass with no existing assertion edited beyond those a slice's plan names — verified by that command (ran at shape: 645 files, 2621 passed, 1 skipped; both typechecks 0 diagnostics; a first run failed `tests/bench-tool-ab.test.ts` twice, `checkout-changed` while a probe file was being written, green alone and on the rerun)
- [ ] 0.30.0 carries it: `package.json` reads 0.30.0 with a dated `[0.30.0]` CHANGELOG entry naming the changes, and the `pi-compatibility` workflow passes on the release's merge commit, verified on the release, outside the code — verified by `tests/package-version.test.ts`, `tests/package-changelog.test.ts` and that workflow run

## Now
Slice 1 (Malformed anchors resolve as a code) is next; no branch yet. Next action: `slice` in a fresh session.

## Design
- **Chosen:** each tool's module codes its own failures where it already handles them. `parseLineRef` (`src/hashline.ts`) throws a typed invalid-anchor error, which `edit`'s execute returns through `buildEditError` as `invalid-anchor`, beside `hash-mismatch` and `overlapping-edit` (`src/edit.ts:614`). `grep`'s existing catch of the built-in grep's rejection (`src/grep.ts:423`, `withRegexHint`) returns `path-not-found` or `invalid-params-combo` values instead of rethrowing. Bundles change inside `buildLocalBundle` (`src/read-local-bundle.ts`) and the text in `src/read-output.ts`. Section ends change in the markdown mapper. One `cwdDisplayPath` in `src/path-utils.ts` replaces `grep`'s inline rule and serves `sg.ts` and `write.ts`.
- **Other:** one wrapper at the value-mode boundary that turns any error a Hashline tool throws into `{ ok: false, error: { code: "tool-error" } }`.
- **Simpler by reader load:** the wrapper is fewer lines, but its one code tells a script nothing about the remedy, it would quietly turn a Hashline bug into a value, and it puts a second source of codes beside `src/ptc-error-codes.ts`. The chosen design keeps each code where a reader of anchors or grep already looks.

## Seams
- `edit` and `grep` execute plus the `tool_result` handler → `tests/codemode-error-values.test.ts`'s `harness()`; the real executor → `tests/pi-host-codemode-boundaries.test.ts`
- `buildLocalBundle` and `read`'s bundle text → `tests/read-local-bundle.test.ts`, `tests/read-local-bundle-integration.test.ts`, `tests/read-output-bundle.test.ts`
- The markdown mapper → `tests/readmap-mappers-files.test.ts`
- `cwdDisplayPath` through `ast_search` and `write` → `tests/sg-output.test.ts`, `tests/write-truncation.test.ts`
- Release → `tests/package-version.test.ts`, `tests/package-changelog.test.ts`, the `pi-compatibility` workflow
- Real artifact: `pi --no-extensions --no-session -e <repo>/index.ts -e builtin:codemode --tools +codemode --mode json -p`, by `AGENTS.md` § Prove, reading `tool_execution_end` events

## Slices
1. **Malformed anchors resolve as a code** — delivers `invalid-anchor` in `src/ptc-error-codes.ts`, `parseLineRef`'s typed error, and `edit` returning it under value mode for each anchor field, the message unchanged; its reach is `git grep -n -E "parseLineRef|Invalid line reference|does not exist: line numbers start" -- src prompts docs tests README.md`, each hit listed or excluded by name, plus `docs/structured-output.md`'s code list · proof: the new `tests/codemode-error-values.test.ts` cases and the `tests/pi-host-codemode-boundaries.test.ts` case red on main, green after; a codemode drive whose script sends `"abc"` as an anchor with `errorMode: "value"`, its `tool_execution_end` showing `invalid-anchor` · blocked-by — · status next
2. **Grep failures resolve as codes** — delivers `grep` returning `path-not-found` for a missing path and `invalid-params-combo` for a regex or glob ripgrep can't parse, the regex hint kept; its reach is `git grep -n -E "withRegexHint|Path not found|regex parse error|error parsing glob" -- src prompts docs tests` · proof: new `tests/codemode-error-values.test.ts` cases red on main, green after; `tests/grep-regex-error-hint.test.ts` stays green · blocked-by — · status next
3. **Bundles survive ambiguous names** — delivers `buildLocalBundle` skipping a name that matches several symbols, the bundle text naming each skipped name, and an empty bundle saying it found no support · proof: new `tests/read-local-bundle.test.ts` and `tests/read-local-bundle-integration.test.ts` cases red on main, green after · blocked-by — · status next
4. **Bundles carry referenced types** — delivers interfaces, type aliases and enums the symbol names as local support, classes still left out · proof: the `describe` → `Shape` case in `tests/read-local-bundle-integration.test.ts` red on main, green after · blocked-by 3 · status next
5. **Markdown sections span subsections** — delivers the markdown mapper ending a heading's range before the next heading at its level or higher, and `MAPPER_VERSION` 2 · proof: a new `tests/readmap-mappers-files.test.ts` case red on main, green after; the existing markdown map tests reviewed for ranges they pin · blocked-by — · status next
6. **Outside paths read absolute** — delivers `cwdDisplayPath` in `src/path-utils.ts`, used by `grep`, `ast_search` and `write`; its reach is `git grep -n "relative(" -- src`, each hit listed or excluded by name · proof: new `tests/sg-output.test.ts` and `tests/write-truncation.test.ts` cases red on main, green after · blocked-by — · status next
7. **Release 0.30.0** — delivers the version bump and a dated `[0.30.0]` CHANGELOG entry naming the changes; `npm publish` stays the owner's · proof: `tests/package-version.test.ts`, `tests/package-changelog.test.ts`; the `pi-compatibility` workflow on the merge commit · blocked-by 1, 2, 3, 4, 5, 6 · status next

## Not yet specified

## Out of scope
- From the probe, left as they are: the wrong-hash message's "1 line has changed since last read" for a made-up hash, the generic `symbol-warning` code on a missing symbol, maps counting a trailing newline as a line, `grep` searching `.git/` (Pi's native `--hidden`, `pi-coding-agent/dist/core/tools/grep.js:90`), one `bash` hint per command, and the direct `edit` result carrying no diff
- A codemode `bash` running `rm -rf` took 60–140 s while `rm -r` took 5 ms; no code under `src/` handles `rm`, so another loaded extension holds it, for the owner to trace

## Decisions
