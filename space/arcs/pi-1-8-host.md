---
status: active
from: codegraph:space/handoffs/2026-11-02-codegraph-ci-checks-hashline.md
---
# Pi 1.8.0 is the one tested host

Pi, the coding agent this extension plugs into, is now at version 1.8.0, which the owner runs, while the extension is still tested against Pi 1.7.0. A trial on 1.8.0 found nothing broken. This arc moves testing to Pi 1.8.0 and writes the version down in one place, so the next move touches one line. It also clears small leftovers earlier arcs found: two pieces of code that do nothing, a file list in the terminal view that names outside files by a `../../` path, a test whose failure doesn't say by how much, and a test that fails only when the whole suite runs. It guards the line hash a neighbor project depends on, and ships the result as 0.31.0.

## Destination
The extension is developed and tested against Pi 1.8.0 as its one host (ruling 0005), its version named once in the docs; the cuts and fixes routed from known-bugs (Known bugs stop recurring), own-changes (Own changes keep anchors exact), pi-1-7-host (Pi 1.7.0 is the one tested host) and probe-findings (The tool probe's findings are fixed) land without other behaviour change; a test here pins the line hash pi-codegraph's CI checks; it ships as 0.31.0.

## Done when
- [ ] The locked host is Pi 1.8.0, the whole Pi graph at one version, and `npm test && npm run typecheck` pass on it — verified by `npm ls @earendil-works/pi-coding-agent @earendil-works/pi-schema @earendil-works/pi-telemetry`, `npm run typecheck:pi-host`'s one-version audit and the suite run (ran at shape: main `982fc47e`, all three 1.7.0; the host tests under `PI_COMPAT_HOST` on a 1.8.0 install, 35 files and 84 tests passed, `typecheck:pi-host` `"version":"1.8.0"`, exit 0)
- [ ] README.md and AGENTS.md name the locked Pi version once, at `README.md:23` — verified by `git grep -n 'Pi 1.8.0' -- README.md AGENTS.md` printing that line alone, and `tests/doc-host-version.test.ts` (ran at shape: `git grep -n 'Pi 1.7.0'` printed `AGENTS.md:93`, `AGENTS.md:125`, `README.md:23`, `README.md:33`)
- [ ] Grep output's `limit` fallback and edit's re-note after its own write are gone — verified by `git grep -nE 'limit\?: number;|input\.limit|options\.wasReadInSession\?\.\(absolutePath\)\) options\.onFileAnchored' -- src/grep-output.ts src/edit.ts` printing nothing, and the suite (ran at shape: printed `src/edit.ts:1311`, `src/grep-output.ts:69`, `src/grep-output.ts:159`)
- [ ] Grep's and ast_search's expanded terminal view list a file outside the cwd by its absolute path, a file inside by its cwd-relative one — verified by a new case in `tests/search-render-tui.test.ts` (ran at shape: a probe test on main rendered `../../../tmp/outside-probe/a.ts (1)` for both tools)
- [ ] `tests/pi-host-recipe-discovery.test.ts`, failing on a tool left out of the codemode inline catalog, prints the catalog's estimated tokens and the 3000 budget — verified by that test red under read's `path` description lengthened by about 30 words (ran at shape: under that mutation both cases failed with `AssertionError: edit omitted from default budget`, no numbers)
- [ ] A test pins what pi-codegraph's CI imports: `computeLineHash` and `ensureHashInit` from `src/hashline.ts`, and the hashes `cef`, `a85` (with and without a trailing CR), `d05` and `1df` for pi-codegraph's golden lines; its failure message says to send pi-codegraph a handoff — verified by `tests/hashline-codegraph-contract.test.ts` (new), red under a hash mutation (ran at shape: absent; main hashes `export function foo() {}`, `  return 1;`, `  return 1;\r`, ``, `export function alpha() {` to `cef,a85,a85,d05,1df`)
- [ ] `tests/bench-tool-ab.test.ts`'s stub-host cases pass while another process writes into this checkout during them, as other tests may under the full suite — verified by `npx vitest run tests/bench-tool-ab.test.ts -t "stub host"` beside a writer rewriting an untracked file in the checkout every 5 ms, then 5 full `npm test` runs in a row (ran at shape: in a worktree of `982fc47e` beside that writer, 2 of 3 stub-host cases failed, `[1/8] FAIL p/m stock … checkout-changed`; without it main passed 5 full runs in a row, so the full-suite failure isn't reproducible on demand)
- [ ] 0.31.0 is released: the version is 0.31.0, and its `[0.31.0]` CHANGELOG entry names Pi 1.8.0 as the tested host and the outside-path display — verified by `tests/package-version.test.ts`, `tests/package-changelog.test.ts` and the `pi-compatibility` workflow on the release commit (ran at shape: version 0.30.0)

## Now
slice 1 (Locked host moves to Pi 1.8.0) is active, branch `pi-1-8-host/01-locked-host`. Next action: build it.

## Design
- **Chosen:** each item lands where it lives: the lock and docs together, the two cuts in place, the TUI lists calling `cwdDisplayPath` as the model-facing text does, the budget numbers in the test's own assertion message from the `estimatedDeclarationTokens` the harness already reports, and pi-codegraph's contract as golden vectors in one test of ours, the same lines its own test uses.
- **Other:** one shared contract file: the golden lines and hashes as JSON in `src/`, read by our test and by pi-codegraph's from its clone, so both repos assert one list.
- **Simpler by reader load:** the chosen: a reader of either repo sees the vectors in the test, no file format crosses repos, and pi-codegraph's test needs no change; the shared file would add a cross-repo interface for four lines.

## Seams
- `package.json` devDependencies and `package-lock.json` → `npm ls`; `scripts/typecheck-pi-host.mjs`'s one-version audit → `tests/pi-host-declarations.test.ts`
- Host version wording in README.md, AGENTS.md and `docs/` → `tests/doc-host-version.test.ts`
- `tests/helpers/selected-host-codemode.mjs`'s `SessionManager.open(path)` (Pi 1.8.0 changed where it creates new sessions) → the host tests through it
- `buildGrepOutput` in `src/grep-output.ts` → `tests/grep-*.test.ts`; `src/edit.ts`'s write path → `tests/edit-*.test.ts`, `tests/anchor-freshness*.test.ts`
- The registered grep and ast_search tools' `renderResult` → `tests/search-render-tui.test.ts`
- The codemode inline catalog through the selected-host harness → `tests/pi-host-recipe-discovery.test.ts`
- `src/hashline.ts`'s `computeLineHash` and `ensureHashInit` → `tests/hashline-codegraph-contract.test.ts` (new)
- `scripts/bench/tool-ab.mjs`'s checkout guard through the stub host → `tests/bench-tool-ab.test.ts`, under the full `npm test`
- `CHANGELOG.md` and the version → `tests/package-changelog.test.ts`, `tests/package-version.test.ts`; `.github/workflows/pi-compatibility.yml` → its run
- Real artifact: the installed `pi` (1.8.0): `pi --no-extensions --no-session -e <repo>/index.ts --mode json -p "<prompt>"`, observed in the `tool_execution_end` events

## Slices
1. **Locked host moves to Pi 1.8.0** — delivers the eight Pi packages locked at 1.8.0; the version named at `README.md:23` alone, dropped from `README.md:33`, `AGENTS.md:93` and `AGENTS.md:125`; the harness's `SessionManager.open(path)` checked against 1.8.0's change · proof: the first two done-when checks red→green; a live drive on the installed Pi 1.8.0 of `read` on a 3-line file · blocked-by — · status active
   Takes pi-1-7-host (Pi 1.7.0 is the one tested host)'s cut: name the Pi version once, at `README.md:23`, since each host move rewrote all four (#256, #310, #352).
   **Plan.** Goal: done-when 1 (lock at 1.8.0, one version, suite and typecheck green) and 2 (README.md and AGENTS.md name it once, at `README.md:23`).
   Assumptions: Pi 1.8.0 pins its Pi deps exactly (`npm view @earendil-works/pi-coding-agent@1.8.0 dependencies`: pi-ai, pi-agent-core, pi-tui, pi-mcp, pi-codemode, pi-schema at `1.8.0`), so bumping the three devDependencies moves all eight; engines stay `>=22.19.0` (measured); 1.8.0's `find.js`, `grep.js`, `render-utils.js`, `edit.js`, `edit-diff.js`, `read.js` equal 1.7.0's byte for byte, `bash.js` differs only by `commandTransport` (`cmp`/`diff`, measured), so the source comments citing "Pi 1.7.0's" stay true and stay. `SessionManager.open(path)` without `sessionDir` changed only where `/new`, `/fork`, `/clone` create new sessions (1.8.0 CHANGELOG); the harness calls none of them, only `getLeafId`, `branch` and appends to the opened file (`tests/helpers/selected-host-codemode.mjs:306-320`), so it needs no change, checked by the recipe tests green on 1.8.0.
   Reach (from `git grep -n '1\.7\.0' -- ':!space' ':!CHANGELOG.md' ':!package-lock.json'`):
   - `package.json:73-75` devDependencies and `package-lock.json` → 1.8.0, by `npm install`
   - `README.md:23` → 1.8.0; `README.md:33` "the locked Pi 1.7.0" → "the locked Pi"; `AGENTS.md:93` "the Pi 1.7.0 that `package-lock.json` locks" → "the Pi version `package-lock.json` locks, named in README.md"; `AGENTS.md:125` "a freshly loaded live Pi 1.7.0 session" → "a freshly loaded live session on the locked Pi"
   - `tests/doc-host-version.test.ts`: a new case, README.md and AGENTS.md together name the locked version exactly once
   - Excluded: `src/bash-renderer.ts:96`, `src/find.ts:184`, `src/find.ts:510`, `src/grep.ts:258`, `tests/find-path-pattern.test.ts:7`, `tests/grep-context-output.test.ts:15` (cite the 1.7.0 source they copy, unchanged in 1.8.0, measured above)
   Behaviors: the version named once — expected value from the arc's done-when 2; the new case red on main (four mentions), green after. Lock: `doc-host-version`'s existing case and `pi-host-declarations` are the checks, red on the 1.8.0 lock before the doc edits.
   Proof: `npm ls @earendil-works/pi-coding-agent @earendil-works/pi-schema @earendil-works/pi-telemetry`; `git grep -n 'Pi 1.8.0' -- README.md AGENTS.md`; `npm test && npm run typecheck`; live drive with the installed `pi` (1.8.0) of `read` on a 3-line file, reading `tool_execution_end`.
2. **Dead code paths are cut** — delivers `BuildGrepOutputInput.limit?` and its `input.limit ?? input.totalMatches` fallback removed, the message using `totalMatches`, and `src/edit.ts:1311`'s re-note removed · proof: the third done-when check red→green; `npm test && npm run typecheck`; a live drive of a `grep` and an `edit` · blocked-by 1 · status next
   Takes known-bugs (Known bugs stop recurring)'s cut (one caller, `src/grep.ts:768`, always passes `effectiveLimit`) and own-changes (Own changes keep anchors exact)'s cut (a no-op since anchor freshness became a Set; probe 2026-11-15, `npm test` 643 files passed).
3. **Outside files list absolute** — delivers `src/grep.ts:920` and `src/sg.ts:539` calling `cwdDisplayPath` · proof: the new case in `tests/search-render-tui.test.ts` red on main, green after; no live drive, since `--mode json` carries no TUI render · blocked-by 1 · status next
   Takes probe-findings (The tool probe's findings are fixed)'s cut: one display rule for every path, as slice 6 (Outside paths read absolute) set for the model-facing text.
4. **Budget failure shows its numbers** — delivers the two `omitted from default budget` assertions naming the catalog's estimated tokens and the 3000 budget · proof: test-only, red under the done-when check's mutation, its message carrying the numbers · blocked-by 1 · status next
   Takes pi-1-7-host (Pi 1.7.0 is the one tested host)'s route (main at 2998 of 3000; session `2026-11-29T17-05-25-873Z` made three cuts before measuring).
5. **Line hash contract is pinned** — delivers `tests/hashline-codegraph-contract.test.ts` importing `computeLineHash` and `ensureHashInit` from `../src/hashline.ts`, asserting pi-codegraph's golden vectors, its message naming a handoff to pi-codegraph · proof: test-only, red under `computeLineHash` hashing the trailing CR · blocked-by 1 · status next
   Takes codegraph's handoff `codegraph:space/handoffs/2026-11-02-codegraph-ci-checks-hashline.md`.
6. **Bench test survives the full suite** — delivers the stub-host cases guarding a scratch git repo in place of this checkout, so no other test's write fails them, the guard's own behaviour still pinned by the `guardedWorker` and `checkoutTree` cases · proof: the seventh done-when check, red beside the writer on main, green after · blocked-by 1 · status next
   Takes probe-findings (The tool probe's findings are fixed)'s route, the third close to see it (#359 Scope, #351 Scope, `809acc0f`).
7. **Release 0.31.0** — delivers the version bump and a dated `[0.31.0]` CHANGELOG entry: Pi 1.8.0 as the tested host, the outside-path display · proof: `tests/package-version.test.ts`, `tests/package-changelog.test.ts`; the `pi-compatibility` workflow on the merge commit · blocked-by 1, 2, 3, 4, 5, 6 · status next

## Not yet specified
- The `spawnSync tar EPIPE` probe-findings (The tool probe's findings are fixed)'s route also names: unseen in 5 full runs at shape; name its cause if it turns up during slice 6 (Bench test survives the full suite)'s runs.

## Out of scope
- Pi older than 1.8.0 (ruling 0005).
- Pi 1.8.0 features that touch none of our tools: `pi.appendUsage()`, MCP 2026-07-28, OpenRouter `/images` models, `getShellConfig`'s `commandTransport` (no caller here).
- Freeing headroom in the codemode inline catalog; slice 4 only reports the numbers.
- read-edit-ab (Read and edit are measured against the alternatives)'s cut moving the bench's `sample.mjs`, `verdict.mjs` and `gaps.mjs` into `scripts/bench/`, and known-bugs (Known bugs stop recurring)'s trigger naming the RPC drive in `AGENTS.md` § Prove: left waiting.
- The jidoka-side follow-ups (git-guard, the judge, `shape` and `slice` skill changes, the `env` guard, the mention lint).
- `npm publish`: the owner runs it after slice 7 (Release 0.31.0).

## Decisions
- [0003 Host-provided peers keep "*" ranges](../decisions/0003-host-peers-stay-wildcard.md)
- [0005 One tested host](../decisions/0005-one-tested-host.md)
- Owner, 2026-12-04 (chat): check Pi 1.8.0 first, then move the lock with the version named once; take the cuts of known-bugs (Known bugs stop recurring), own-changes (Own changes keep anchors exact) and probe-findings (The tool probe's findings are fixed), the budget numbers, the bench flake (diagnose first, scratch-repo guard as fallback) and codegraph's handoff as a pin test; 0.31.0, merged by the agent, published by the owner.
