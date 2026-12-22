---
status: active
---
# Pi 1.11.0 is the one tested host

Pi, the coding agent this extension plugs into, is now at version 1.11.0, and it changed how its file tools read a path: a name such as `@types/a.ts`, or one holding an unusual space, is now taken as written. This extension still rewrites such names, so it misses files Pi finds, sometimes opens a different file, and creates new files in the wrong folder. This arc moves testing to Pi 1.11.0, makes the extension's tools open and create the same files Pi's own would, and releases 0.33.0.

## Destination
The extension is developed and tested against Pi 1.11.0 as its one host (ruling 0005), `read`, `write`, `edit`, `ls`, `find`, `grep` and `ast_search` resolve a path by Pi 1.11.0's rules, anchors and freshness follow the file opened, and it ships as 0.33.0.

## Done when
- [ ] The locked host is Pi 1.11.0, all eight Pi packages at one version, `README.md` names it once across `README.md` and `AGENTS.md`, the docs link its codemode guide, and the full suite passes on it — verified by `npm ls @earendil-works/pi-coding-agent @earendil-works/pi-schema @earendil-works/pi-telemetry`, `git grep -n 'Pi 1\.11\.0' -- README.md AGENTS.md`, `git grep -nE "Pi 1\.9\.0's|v1\.9\.0" -- docs` printing nothing, `npm run typecheck:pi-host`, and `npm test && npm run typecheck` (ran at shape: `npm ls` all 1.9.0; the first `git grep` printed nothing, the second `docs/codemode-recipes.md:23` and `docs/structured-output.md:125`; a scratch clone of `6f1430ea` locked to 1.11.0 gave `npm test` 51 failed, 2611 passed, 1 skipped, in `createCodemodeSection`'s callers, `tests/doc-host-version.test.ts` and `tests/read-integration.test.ts`; `typecheck` clean; `typecheck:pi-host` with `PI_COMPAT_HOST` `"version":"1.11.0"`, 0 diagnostics)
- [ ] A path is used as written: for `@types/global.d.ts` and `会議　メモ.md` (U+3000), `read`, `write`, `edit`, `ls`, `find` and `grep` open or create the file Pi's own tool does, `ast_search` the same one, `edit`'s `from_path` too; with `both x.txt` and `both　x.txt` both there, each name opens its own file; `find` names an entry `@scope/at.md` without `./` — verified by `npm test -- tests/pi-host-path-parity.test.ts tests/find-cwd-paths.test.ts` and `git grep -nE 'replace\(/\^@/|normalizeAtPrefix' -- src` printing nothing (ran at shape: `tests/pi-host-path-parity.test.ts` not found, it is what the arc builds; a scratch probe of both tools on 1.11.0: Hashline's `read`, `edit`, `ls`, `find`, `ast_search` and `from_path` not found under `@…`, `grep` without anchors, `write` made `types/new.d.ts` and `議 事.md`, `both　x.txt` read `both x.txt`; the `git grep` printed 5 lines in `src/edit.ts`, `src/pending-diff-preview.ts`, `src/read.ts` and 2 in `src/path-utils.ts`)
- [ ] A name no file has as written finds the file by Pi 1.11.0's other spellings, in its order: U+202F before AM/PM, NFD, a curly apostrophe, then plain spaces for Unicode ones; a `file://` URL opens its file; the name as written wins over another spelling; `write` tries none — verified by `npm test -- tests/pi-host-path-parity.test.ts` (ran at shape: not found, it is what the arc builds; the scratch probe: Pi's `read` opened `Shot 1.02 PM.txt`, `L'ecran.txt` and a `file://` URL and its `ls`, `find` and `grep` a folder `Dir PM.d`, Hashline's `read`, `ls` and `find` gave not found, `grep` no anchors)
- [ ] Anchors and freshness follow the file opened: a file read by one spelling is edited by another with no re-read asked, its change by an own tool marks the earlier read stale, `edit`'s pending preview shows that file, and its result names the spelling found — verified by `npm test -- tests/path-spelling-anchors.test.ts` (ran at shape: not found, it is what the arc builds; the scratch probe: after `read` of `./@src.ts`, `edit` of `@src.ts` gave `File not found: src.ts`)
- [ ] 0.33.0 is released: the version is 0.33.0, its `[0.33.0]` CHANGELOG entry names Pi 1.11.0 as the tested host and the path change, and the `pi-compatibility` workflow is green on the release commit (verified on GitHub Actions) — verified by `npm test -- tests/package-version.test.ts tests/package-changelog.test.ts` and `gh run list --workflow pi-compatibility.yml` on the release commit (ran at shape: `package.json` version `0.32.0`)

## Now
Slice 2 (Paths are used as written) is done. Next action: plan and build slice 3 (Other spellings find the file) with `slice`.

## Design
- **Chosen:** `src/path-utils.ts` owns the rules: `resolveToCwd` resolves a path as written (what `write` creates), and one new synchronous function, ported from Pi 1.11.0's `resolveReadPath` (`dist/core/tools/path-utils.js`, not exported by the package), returns the first spelling that names an entry by `lstat`. Each tool calls it once at its start and uses that one absolute path for opening, queueing, anchors and freshness; the previews and links, which are synchronous, call the same function.
- **Other:** one `tool_call` hook rewrites `path` and `from_path` to the found absolute path before a tool runs, the tools resolving nothing themselves.
- **Simpler by reader load:** the chosen. The hook has fewer call sites, but "which file does this open?" would then be answered outside the tool, in state changed before it ran, the transcript would show a path the model never sent, and tests calling a tool directly would skip the rule.

## Seams
- `package.json` devDependencies and `package-lock.json` → `npm ls`; `scripts/typecheck-pi-host.mjs` → `tests/pi-host-declarations.test.ts`
- Host version wording in `README.md`, `AGENTS.md` and `docs/` → `tests/doc-host-version.test.ts`
- `tests/helpers/selected-host-codemode.mjs`'s `createCodemodeSection` call → `tests/pi-host-codemode-*.test.ts`, `tests/pi-host-recipe-*.test.ts`, `tests/pi-host-store-*.test.ts`
- Each registered tool's `execute`, its opened file set against the selected host's own tool on the same tree → `tests/pi-host-path-parity.test.ts`
- `read` then `edit` through the registered tools, and the pending preview → `tests/path-spelling-anchors.test.ts`
- `CHANGELOG.md` and `package.json` version → `tests/package-changelog.test.ts`, `tests/package-version.test.ts`; `.github/workflows/pi-compatibility.yml` → GitHub Actions run
- Real artifact: the installed `pi` (1.11.0), driven by `AGENTS.md` § Prove, `--tools +find,+ls` for the deferred tools, observed in `tool_execution_end` events and the files on disk

## Slices
1. **Locked host moves to Pi 1.11.0** — delivers the eight Pi packages locked at 1.11.0, `README.md:23` naming it, `docs/codemode-recipes.md:23` and `docs/structured-output.md:125` linking its codemode guide, `tests/helpers/selected-host-codemode.mjs` passing `createCodemodeSection` its pending namespaces (none), and `tests/read-integration.test.ts` expecting an image note that names the file · proof: done-when check 1 red→green; a live `read` of a 3-line file on Pi 1.11.0 · blocked-by — · status done
   Three devDependencies to 1.11.0 (exact) move all eight Pi packages; `README.md:23` names it, the two docs link the v1.11.0 codemode guide; the harness passes `createCodemodeSection` no pending namespace; the image test expects `Read image file <path> [image/png]` · deviation: none · on the 1.11.0 lock before the edits 51 tests red in 23 files, green after: `npm test` 646 files, 2662 passed, 1 skipped, `typecheck` clean, `typecheck:pi-host` `"version":"1.11.0"`, 0 diagnostics; check 1's `git grep`s as named; live on Pi 1.11.0 `read` gave `1:1df|export function alpha() {` and `Read image file p.png [image/png]`; review both axes no findings (`057331363ac8`) · #378
2. **Paths are used as written** — delivers `resolveToCwd` keeping a leading `@` and Unicode spaces, the five `replace(/^@/, "")` calls in `src/read.ts`, `src/edit.ts` and `src/pending-diff-preview.ts` gone, and `find` naming `@scope/at.md` without `./` (a `~` name keeps it) · proof: done-when check 2 red→green; a live drive on Pi 1.11.0 where `read` opens `@types/a.ts` (at shape: `File not found: types/a.ts`) and `write` creates `@types/new.ts` with no `types/` folder made · blocked-by 1 · status done
   `resolveToCwd` expands `~` alone; the five `@` strips are gone; `from_path` is no longer trimmed (review: a name edged with U+3000 took, and moved, another file's lines), and one naming the edited file is dropped before the anchor remap (review: with any name, on main too, a stale source anchor took a different identical line); `find` prints `@scope/at.md` · deviation: none · focused tests on main's `src/`: 38 red, 41 passing (pins and older tests); on the branch 79 passed; `npm test` 647 files, 2706 passed, 1 skipped, `typecheck` and `typecheck:pi-host` clean; check 2's `git grep` prints nothing; live on Pi 1.11.0 `read` opened `@types/a.ts`, `write` made `@types/new.ts` with no `types/`, `move_lines` took line 2 of `会議　メモ.md`; review both axes, highs and mediums fixed · #379
3. **Other spellings find the file** — delivers the ported lookup in `src/path-utils.ts`, `file://` URLs among its forms, used by `read`, `edit` with `from_path`, `ls`, `find`, `grep`, `ast_search`, the pending preview and the tool links, with `edit`'s result naming the spelling found · proof: done-when checks 3 and 4 red→green; a live drive on Pi 1.11.0 reading a macOS screenshot-style name (U+202F) by a plain space, then editing it · blocked-by 2 · status next
   From slice 2: the pending preview resolves a path on its own, so `~/a.ts` gets no preview; an absolute path with `.` or `..` isn't normalized, so a `from_path` spelled so isn't seen as the edited file.
4. **Release 0.33.0** — delivers the version bump to 0.33.0 (`package.json`, `package-lock.json`) and a dated `[0.33.0]` `CHANGELOG.md` entry naming Pi 1.11.0 as the tested host and the path change, `@src/a.ts` no longer meaning `src/a.ts` among it · proof: done-when check 5, `npm pack --dry-run --ignore-scripts` · blocked-by 1, 2, 3 · status next
   From slice 2: the CHANGELOG entry also names `from_path` kept as written, spaces at its ends too, and a `from_path` naming the edited file refused on a stale anchor where it took another line.

## Not yet specified
- Pi queues an edit on each spelling's place (`withFileMutationQueues`, not exported); Hashline looks the file up before it queues on one, so a write creating the name as written beside an edit that found another spelling could miss; act if it turns up in use.

## Out of scope
- Pi older than 1.11.0 (ruling 0005).
- A fallback from `@src/a.ts` to `src/a.ts`: Pi dropped it, and none of 41,280 file-tool calls in the owner's sessions of the last 60 days began with `@` (measured at shape).
- Pi 1.10.0's `registerPendingNamespace` and 1.11.0's `directCallError`: Hashline has no use for either.
- Waiting items on the same files: `src/find.ts`'s Windows globs, `src/retype-guard.ts:127`, `tests/pi-host-recipe-discovery.test.ts:93`'s guideline literals, the `AGENTS.md` wording items.
- `npm publish`: the owner runs it after slice 4 (Release 0.33.0).

## Decisions
- [0003 Host-provided peers keep "*" ranges](../decisions/0003-host-peers-stay-wildcard.md)
- [0005 One tested host](../decisions/0005-one-tested-host.md)
- Owner, 2026-12-22 (chat): move the locked host straight to Pi 1.11.0, copy its path rules exactly with no `@` fallback, cover `ast_search` and `from_path`, adopt no new Pi API, leave the waiting items, and release 0.33.0 (agent-merged, owner publishes).
