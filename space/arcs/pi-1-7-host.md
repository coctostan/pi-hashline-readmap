---
status: active
---
# Pi 1.7.0 is the one tested host

Pi, the coding agent this extension plugs into, is at version 1.7.0, but the extension is still tested against Pi 1.5.2. Pi 1.6.0 also changed its own file finder: a pattern like `src/*.ts` now looks inside folders, while ours still matches file names only and answers such a pattern with nothing and a hint. This arc moves testing to Pi 1.7.0, brings our finder in line with Pi's, and ships the result as 0.29.0.

## Destination
The extension is developed and tested against Pi 1.7.0 as its one host (ruling 0005); `find` reads a pattern containing `/` from `path`, as Pi's find and our grep's `glob` do, and the tools' descriptions say what Pi 1.7.0 returns. Ships as 0.29.0.

## Done when
- [ ] The locked host is Pi 1.7.0, with the whole Pi graph, `pi-schema` and `pi-telemetry` included, at one version — verified by `npm ls @earendil-works/pi-coding-agent @earendil-works/pi-schema @earendil-works/pi-telemetry` and `npm run typecheck:pi-host`'s one-version audit (ran at shape: main `809acc0f`, pi-coding-agent and pi-schema at 1.5.2)
- [ ] `npm test && npm run typecheck` pass on that lock, `tests/doc-host-version.test.ts` among them, and bash's description names `full_output_error` as `tests/pi-host-codemode-descriptions.test.ts` asks — verified by the suite run (ran at shape: a scratch worktree of `809acc0f` with the lock at 1.7.0, 2 of 644 files failed: `doc-host-version` on README.md:23, 33 and AGENTS.md:93, 125 naming Pi 1.5.2, and `pi-host-codemode-descriptions` on bash's description lacking `full_output_error`; 2602 tests passed; typecheck clean)
- [ ] `find` reads a pattern containing `/` from `path`, as Pi 1.6.0's find does: `src/*.ts` finds `src/a.ts` but not `pkg/src/b.ts`, `**/src/*.ts` finds both, `./src/*.ts` acts as `src/*.ts`, `src/**` finds what is under `src` but not `src`; an all-lowercase pattern ignores case; each with fd and without; the slash-pattern hint is gone and `prompts/find.md` says so — verified by a new `tests/find-path-pattern.test.ts` (ran at shape: main `809acc0f`, the test absent; `src/*.ts` returned `No files found matching pattern: src/*.ts` and the basename hint, with fd and without; `readme.md` found `README.md` with fd, nothing without)
- [ ] grep's provider-visible `glob` description names `path` as its base — verified by the `glob` pin in `tests/helpers/tool-contract-pins.ts`, run by `tests/tool-prompt-metadata.test.ts` (ran at shape: `src/grep.ts:43` reads `"Glob filter"`)
- [ ] With `PI_COMPAT_HOST` set, the tests' pi-ai alias resolves into the selected host's `pi-coding-agent`, and unset into the lock's — verified by a new case in `tests/pi-compat-host-selection.test.ts` (ran at shape: `vitest.config.ts` loaded under `PI_COMPAT_HOST` set to the installed Pi 1.7.0 aliased `<repo>/node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/pi-ai-extension-view.js`)
- [ ] 0.29.0 is released: the version is 0.29.0, and its `[0.29.0]` CHANGELOG entry names Pi 1.7.0 as the tested host, find's path patterns and bash's `full_output_error` — verified by `tests/package-version.test.ts`, `tests/package-changelog.test.ts` and the `pi-compatibility` workflow on the release commit (ran at shape: version 0.28.2)

## Now
slice 2 (Locked host moves to Pi 1.7.0) is active, branch `pi-1-7-host/02-locked-host`. slice 3 (Patterns are relative to path) is next, not started. Next action: build slice 2.

## Design
- **Chosen:** `find` keeps its own fd search and takes Pi 1.7.0's rule into it: a pattern containing `/` goes to fd with `--full-path`, prefixed by the glob-escaped search path, and `--ignore-case` when it is all-lowercase; the fallback walker matches the same pattern with picomatch against the path from the search root, `nocase` when all-lowercase.
- **Other:** one picomatch matcher for every case: fd lists every entry, as `regex: true` already does in `findWithFdRegex`, and the matcher picks by path or by name; `findWithFd`'s glob variant is cut.
- **Simpler by reader load:** the other, since one rule decides and fd and the fallback agree by construction. Not taken: fd's listing of `~/pi/workspace` is 18.1 MB, past find's 10 MB `maxBuffer` (measured at shape), so a glob search from a large root would fail where it works today.

## Seams
- `package.json` devDependencies and `package-lock.json` → `npm ls`; `scripts/typecheck-pi-host.mjs`'s one-version audit → `tests/pi-host-declarations.test.ts`
- Host version wording in README.md, AGENTS.md and `docs/` → `tests/doc-host-version.test.ts`
- `src/bash-renderer.ts`'s `BASH_DESCRIPTION` → `tests/pi-host-codemode-descriptions.test.ts`, `tests/bash-renderer-metadata.test.ts`, `tests/bash-renderer-wrapper.test.ts`
- `src/find.ts`'s registered `find` (`findWithFd`, `findWithNodeFallback`) → `tests/find-path-pattern.test.ts` (new), `tests/find.test.ts`
- Provider-visible descriptions of `find` and `grep` → `tests/helpers/tool-contract-pins.ts`, through `tests/tool-prompt-metadata.test.ts`; `prompts/find.md` → its phrase pins in `tests/*prompt*.test.ts`
- `vitest.config.ts`'s alias and `scripts/pi-compat-host.mjs`'s `selectCompatHost` → `tests/pi-compat-host-selection.test.ts`
- `CHANGELOG.md` and the version → `tests/package-changelog.test.ts`, `tests/package-version.test.ts`, `tests/package-content.test.ts`
- `.github/workflows/pi-compatibility.yml` → its run on the slice's PR
- Real artifact: the installed `pi` (1.7.0): `pi --no-extensions --no-session -e <repo>/index.ts --mode json -p "<prompt>"`, `--tools +find,+ls` for `find`, observed in the `tool_execution_end` events

## Slices
1. **Tests alias the selected host's pi-ai** — delivers `vitest.config.ts` taking the pi-ai extension view from `selectCompatHost`'s host, so a `PI_COMPAT_HOST` run's tests see the override's view, and the lock's when unset · proof: the new case in `tests/pi-compat-host-selection.test.ts` red on main, green after; the host tests under `PI_COMPAT_HOST` set to the installed Pi 1.7.0 · blocked-by — · status done
   `vitest.config.ts` aliases pi-ai to `join(selectCompatHost().host, "dist/core/extensions/pi-ai-extension-view.js")` · deviation: `tests/pi-host-codemode-host-selection.test.ts`'s fake 9.9.9 host now symlinks the lock's view, since the alias into it broke the import before its executor check · new case red on main (aliased the lock under an override), green after; under the installed Pi 1.7.0 the host tests ran 81 of 82 green, the one red the bash `full_output_error` pin slice 2 owns; `npm test` 2605 passed, `npm run typecheck` and `typecheck:pi-host` clean · #351
2. **Locked host moves to Pi 1.7.0** — delivers the eight Pi packages locked at 1.7.0; README.md, AGENTS.md and `docs/` naming 1.7.0, or dating their 1.5.2 lines as measurements; bash's description naming `full_output_error`, with its pins; the Pi 1.5.2 comments at `src/bash-renderer.ts:96` and `src/grep.ts:257` checked against 1.7.0 · proof: the first two done-when checks red→green; a live drive on the installed Pi 1.7.0 of `read` on a 3-line file and of a `bash` command · blocked-by 1 · status active
   From slice 1: under `PI_COMPAT_HOST` at the installed Pi 1.7.0, `tests/pi-host-codemode-descriptions.test.ts` fails only on bash's description lacking `full_output_error`, as at shape
   **Plan.** Goal: done-when 1 (lock at 1.7.0, one version) and 2 (suite and typecheck green on it, bash naming `full_output_error`).
   Assumptions: Pi 1.7.0 pins its Pi deps exactly (`npm view @earendil-works/pi-coding-agent@1.7.0 dependencies`: pi-ai, pi-agent-core, pi-tui, pi-mcp, pi-codemode at `1.7.0`), so bumping the three devDependencies moves all eight; engines stay `>=22.19.0` (1.7.0's `engines.node`, measured); 1.7.0's `edit.js`/`edit-diff.js` equal 1.5.2's byte for byte and `formatToolDuration` too (`diff`, measured).
   Reach (from `git grep -n '1\.5\.2' -- ':!space' ':!CHANGELOG.md' ':!package-lock.json'` and `git grep -n full_output_path`):
   - `package.json:73-75` devDependencies and `package-lock.json` → 1.7.0, by `npm install`
   - `README.md:23`, `:33`, `AGENTS.md:93`, `:125` → 1.7.0 (the four `doc-host-version` violations at shape)
   - `src/bash-renderer.ts:14` `BASH_DESCRIPTION`: `native truncation/full_output_path` → `…/full_output_path/full_output_error`; its pins `tests/bash-renderer-metadata.test.ts:58`, `tests/bash-renderer-wrapper.test.ts:65`; `tests/pi-host-codemode-descriptions.test.ts:15` bash line gains `full_output_error?` after `full_output_path?` (field order from 1.7.0's `dist/core/tools/bash.js:43-44`); `prompts/bash.md:25` and `docs/exploratory-functional-testing.md:123` name it beside `full_output_path`
   - `src/bash-renderer.ts:96` → "Pi 1.7.0's" (function identical, measured); `src/grep.ts:257` → "Pi 1.7.0's" (1.7.0's `grep.js` `pushLine` emits `path:N:`/`path-N-` rows, no `--`, read); `tests/grep-context-output.test.ts:14-15` → 1.7.0, if that test stays green on the new lock
   - Excluded: `docs/tool-ab-read-edit/run.json:27-28`, `summary.md:3`, `docs/tool-cost.md:252` (dated measurements on 1.5.2); `docs/tool-cost.md:56` (a recorded old description); `docs/codemode-recipes.md:446` (recipe code, reads `full_output_path` only); `scripts/bench/confusion.mjs:27` (names the source of the error texts, unchanged in 1.7.0); `tests/bench-confusion.test.ts:13`, `tests/bench-tool-ab.test.ts:255`, `tests/fixtures/string-edits/recorded.json` (recorded data and fixtures)
   Behaviors: bash's description names `full_output_error` — expected value from 1.7.0's bash output schema; the three pins edited first and seen red on the old description, green after. Lock and docs have no test of their own to add: `doc-host-version` and `pi-host-declarations` are the checks, red on the 1.7.0 lock before the doc edits.
   Proof: `npm ls` of the Pi packages; `npm test && npm run typecheck`; host tests with `PI_COMPAT_HOST` at the installed Pi 1.7.0; live drive with the installed `pi` (1.7.0) of `read` on a 3-line file and a `bash` command, reading `tool_execution_end`.
3. **Patterns are relative to path** — delivers `find`'s path patterns and case rule by Design's chosen shape, the slash hint cut; find's `pattern` description, its guideline at `src/find.ts:29`, `prompts/find.md`, README.md:119 and the `docs/` lines calling `find` basename-only updated, with their pins; grep's `glob` description naming `path` · proof: `tests/find-path-pattern.test.ts` red on main, green after, with fd and without; the `glob` pin red→green; a live drive on the installed Pi 1.7.0 with `--tools +find,+ls` whose prompt makes the model find `src/*.ts` · blocked-by — · status next
4. **Release 0.29.0** — delivers the version bump and a dated `[0.29.0]` CHANGELOG entry: Changed for Pi 1.7.0 as the tested host, find's path patterns and case rule, and bash's `full_output_error` · proof: `tests/package-version.test.ts`, `tests/package-changelog.test.ts`; the `pi-compatibility` workflow on the merge commit · blocked-by 1, 2, 3 · status next

## Not yet specified
- Whether our fd `--full-path` search matches on Windows: Pi 1.7.0 matches path patterns with minimatch there, since fd before 10.5.1 never matches `--full-path` globs on Windows; act if a Windows miss turns up.

## Out of scope
- Pi older than 1.7.0 (ruling 0005).
- A hint for a `find` pattern or grep `glob` written from the cwd rather than from `path`, until a miss turns up in use.
- The other Pi 1.5 follow-ups in NOW.md's Next: a real-loader pin of the optional enum schemas, integer parameter schemas, `toScriptJson`'s type, `keyHint` from the render context, the npm 11/12 pack matrix, the `Python mapper failed` log, a model-free drive.
- Pi 1.6.0–1.7.0 features that touch none of our tools: dialog `blockedKind`, codemode image generation and decision models, terminal session resume, `after_provider_response`.
- `npm publish`: the owner runs it after slice 4 (Release 0.29.0).

## Decisions
- [0003 Host-provided peers keep "*" ranges](../decisions/0003-host-peers-stay-wildcard.md)
- [0005 One tested host](../decisions/0005-one-tested-host.md)
- Owner, 2026-11-29 (chat): move to Pi 1.7.0; bash's description names `full_output_error`; `find` takes Pi 1.6.0's path patterns and its all-lowercase case rule, with fd and without, a leading `./` dropped, absolute patterns as given, `src/**` excluding `src`, output still from the cwd, the slash hint cut and no new hint; the `vitest.config.ts` alias and grep's `glob` description in, the other Pi 1.5 follow-ups out; 0.29.0, merged by the agent, published by the owner.
