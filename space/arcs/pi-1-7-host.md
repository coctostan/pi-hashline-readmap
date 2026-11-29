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
slice 1 (Tests alias the selected host's pi-ai) is active on branch `pi-1-7-host/01-host-pi-ai-alias`. Next action: build it by its plan.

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
1. **Tests alias the selected host's pi-ai** — delivers `vitest.config.ts` taking the pi-ai extension view from `selectCompatHost`'s host, so a `PI_COMPAT_HOST` run's tests see the override's view, and the lock's when unset · proof: the new case in `tests/pi-compat-host-selection.test.ts` red on main, green after; the host tests under `PI_COMPAT_HOST` set to the installed Pi 1.7.0 · blocked-by — · status active
   - Goal: done-when check 5 ("With `PI_COMPAT_HOST` set, the tests' pi-ai alias resolves into the selected host's `pi-coding-agent`").
   - Assumptions: `selectCompatHost()` already reads `PI_COMPAT_HOST`, treats empty as unset and throws ENOENT on a missing install, so the config inherits all three; Node 26 strips the config's types, so a subprocess can import `vitest.config.ts` and read `resolve.alias[0].replacement`; a test-only change, so no live drive (AGENTS.md § Prove).
   - Reach (`git grep -n "pi-ai-extension-view\|vitest.config\|selectCompatHost"`): `vitest.config.ts` (the alias); `tests/pi-compat-host-selection.test.ts` (new case). Excluded by name: `tsconfig.json` (already includes the config; `scripts/pi-compat-host.d.mts` types the import), `tests/full-suite-green.test.ts` (existence only), the scripts and test helpers calling `selectCompatHost` (unchanged), AGENTS.md:115 (already names `selectCompatHost` as the one selector; this makes it true for the alias).
   - Behaviors: set to a host directory H → the replacement is `H/dist/core/extensions/pi-ai-extension-view.js`, expected from Pi's loader mapping pi-ai to the view inside its own install; red on main, which aliases the lock's. Unset and empty → `<repo>/node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/pi-ai-extension-view.js`, today's value, green on main as a guard.
   - Proof: the new case red on main, green after; `PI_COMPAT_REQUIRE_NU=1 npm test -- tests/pi-host-*.test.ts tests/pi-compat-host-selection.test.ts tests/package-tarball-dist.test.ts tests/package-changelog.test.ts` and `npm run typecheck:pi-host` with `PI_COMPAT_HOST` at the installed Pi 1.7.0; `npm test && npm run typecheck` on the lock.
2. **Locked host moves to Pi 1.7.0** — delivers the eight Pi packages locked at 1.7.0; README.md, AGENTS.md and `docs/` naming 1.7.0, or dating their 1.5.2 lines as measurements; bash's description naming `full_output_error`, with its pins; the Pi 1.5.2 comments at `src/bash-renderer.ts:96` and `src/grep.ts:257` checked against 1.7.0 · proof: the first two done-when checks red→green; a live drive on the installed Pi 1.7.0 of `read` on a 3-line file and of a `bash` command · blocked-by 1 · status next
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
