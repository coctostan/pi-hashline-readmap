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
- [ ] Grep output's `limit` fallback and edit's re-note after its own write are gone — verified by `git grep -nE 'limit\?: number;|input\.limit \?\?|options\.wasReadInSession\?\.\(absolutePath\)\) options\.onFileAnchored' -- src/grep-output.ts src/edit.ts` printing nothing, and the suite (ran at shape: printed `src/edit.ts:1311`, `src/grep-output.ts:69`, `src/grep-output.ts:159`; reworded 2026-12-04 by the slice 2 stop's answer, rerun on main `2fa4ed4f` printing the same three lines)
- [ ] Grep's and ast_search's expanded terminal view list a file outside the cwd by its absolute path, a file inside by its cwd-relative one — verified by a new case in `tests/search-render-tui.test.ts` (ran at shape: a probe test on main rendered `../../../tmp/outside-probe/a.ts (1)` for both tools)
- [ ] `tests/pi-host-recipe-discovery.test.ts`, failing on a tool left out of the codemode inline catalog, prints the catalog's estimated tokens and the 3000 budget — verified by that test red under read's `path` description lengthened by about 30 words (ran at shape: under that mutation both cases failed with `AssertionError: edit omitted from default budget`, no numbers)
- [ ] A test pins what pi-codegraph's CI imports: `computeLineHash` and `ensureHashInit` from `src/hashline.ts`, and the hashes `cef`, `a85` (with and without a trailing CR), `d05` and `1df` for pi-codegraph's golden lines; its failure message says to send pi-codegraph a handoff — verified by `tests/hashline-codegraph-contract.test.ts` (new), red under a hash mutation (ran at shape: absent; main hashes `export function foo() {}`, `  return 1;`, `  return 1;\r`, ``, `export function alpha() {` to `cef,a85,a85,d05,1df`)
- [ ] `tests/bench-tool-ab.test.ts`'s stub-host cases pass while another process writes into this checkout during them, as other tests may under the full suite — verified by `npx vitest run tests/bench-tool-ab.test.ts -t "stub host"` beside a writer rewriting an untracked file in the checkout every 5 ms, then 5 full `npm test` runs in a row (ran at shape: in a worktree of `982fc47e` beside that writer, 2 of 3 stub-host cases failed, `[1/8] FAIL p/m stock … checkout-changed`; without it main passed 5 full runs in a row, so the full-suite failure isn't reproducible on demand)
- [ ] 0.31.0 is released: the version is 0.31.0, and its `[0.31.0]` CHANGELOG entry names Pi 1.8.0 as the tested host and the outside-path display — verified by `tests/package-version.test.ts`, `tests/package-changelog.test.ts` and the `pi-compatibility` workflow on the release commit (ran at shape: version 0.30.0)

## Now
slice 1 (Locked host moves to Pi 1.8.0) is done. slice 2 (Dead code paths are cut) is next, its stop answered: keep the limit count, `limit` required, only the `?? input.totalMatches` fallback cut, the byte-capped case pinned. Slices 3 to 6 are next, none started. Next action: plan and build slice 2 on that answer.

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
1. **Locked host moves to Pi 1.8.0** — delivers the eight Pi packages locked at 1.8.0; the version named at `README.md:23` alone, dropped from `README.md:33`, `AGENTS.md:93` and `AGENTS.md:125`; the harness's `SessionManager.open(path)` checked against 1.8.0's change · proof: the first two done-when checks red→green; a live drive on the installed Pi 1.8.0 of `read` on a 3-line file · blocked-by — · status done
   Three devDependencies to 1.8.0 move all eight Pi packages; `README.md:23` names it, `README.md:33` and `AGENTS.md:93`/`:125` point at the lock; `doc-host-version` gains a once-across-README-and-AGENTS case; the harness needs no change (`/new`/`/fork`/`/clone` unused) · deviation: the new case pins the one mention to README.md, not its line number, so a README edit above line 23 doesn't break it · `npm ls` all 1.8.0; both doc cases red on the 1.8.0 lock with the old docs (four `Pi 1.7.0` lines), green after; `npm test` 645 files passed, `typecheck` and `typecheck:pi-host` (`"version":"1.8.0"`, 0 diagnostics) clean; live `read` on Pi 1.8.0 returned `1:1df|export function alpha() {` · #362
2. **Dead code paths are cut** — delivers `BuildGrepOutputInput.limit` required and its `?? input.totalMatches` fallback removed, the notice still naming the limit (stop answered 2026-12-04: 1), and `src/edit.ts:1311`'s re-note removed · proof: the third done-when check red→green; `npm test && npm run typecheck`; a live drive of a `grep` and an `edit` · blocked-by 1 · status active
   Takes known-bugs (Known bugs stop recurring)'s cut and own-changes (Own changes keep anchors exact)'s cut.
   - Goal: done-when check 3's `git grep` prints nothing; the suite and both typechecks pass.
   - Assumptions: the one production caller, `src/grep.ts:783`, always passes `effectiveLimit` (read); `note` and `has` in `src/read-freshness.ts` share one `Set` and one key, so `src/edit.ts:1311` adds a key `has` just found (read).
   - Reach (`git grep -n 'buildGrepOutput(' -- src tests`, `git grep -nE 'onFileAnchored|wasReadInSession' -- src index.ts`): `src/grep-output.ts:69` (`limit: number`) and `:159` (`input.limit`); `src/edit.ts:1310-1311` (comment and re-note); the eight test calls without `limit`, each given the tool's default `limit: 100`: `tests/grep-output.test.ts:90`, `:116`, `:142`, `tests/grep-output-scopes.test.ts:34`, `tests/context-hygiene-grep.test.ts:35`, `tests/grep-summary.test.ts:10`, `tests/grep-context-reduction.test.ts:28`, `:33`. Excluded: `src/grep.ts:783` already passes it; the other `onFileAnchored` callers note files a result showed, not re-notes. No docs change: `prompts/grep.md:30` already says the notice names `N` past `limit`.
   - Behaviors: (1) a limit-hit result that Pi's 50 KB byte cap also cut names the limit, not the parsed count — expected value from `prompts/grep.md:30` and Pi's own `${effectiveLimit} matches limit reached` notice; new case in `tests/grep-limit-notice-dedup.test.ts` through the registered tool (`limit: 120`, 150 lines of 487 chars; main gives `Search stopped at 120`, parsed 102), red under the fallback's mutation (`input.totalMatches` in the notice). (2) The edit re-note's removal changes nothing observable: no independent source, so the closest check is `tests/anchor-freshness*.test.ts` and `tests/edit-*.test.ts` under the suite, plus the live drive's second anchored edit after an edit.
   - Proof: check 3's `git grep` before and after; `npm test && npm run typecheck`, `npm run typecheck:pi-host`; a live drive on Pi 1.8.0: `grep` on a file, then two anchored `edit`s in a row on it, observed in `tool_execution_end`.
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

## Stops
- slice 2 (Dead code paths are cut) · 2026-12-04 · answered 2026-12-04: 1
  why: the grep cut changes behaviour, a shape deviation: `limit` isn't a dead fallback, since when Pi's 50 KB byte cap cuts a limit-hit result the parsed `totalMatches` falls below the limit (measured on main: `limit: 120`, 150 lines of 487 chars, `totalMatches` 102, notice `Search stopped at 120 matches`), so the planned message would read `Search stopped at 102`
  needs: whether the grep half keeps the limit count, and with it done-when check 3's wording
  1. Keep the count: make `limit` required, cut only the `?? input.totalMatches` fallback, pin the byte-truncated case in a test; check 3's pattern becomes `limit\?: number;|input\.limit \?\?|options\.wasReadInSession\?\.\(absolutePath\)\) options\.onFileAnchored` → the next session plans slice 2 on that and builds both cuts (recommended)
  2. Edit half only: cut `src/edit.ts:1311`'s re-note (a no-op: `note` adds to the `Set` `has` already holds), leave grep as it is; check 3 drops its grep terms → the next session plans and builds the edit cut alone
  3. Accept the change: the notice names the parsed count (`Search stopped at 102`) as shaped; check 3 stands → the next session builds slice 2 as shaped, with a test pinning the new count
