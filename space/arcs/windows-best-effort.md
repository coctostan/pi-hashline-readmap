---
status: active
---
# Windows paths work as Pi's do

People run Pi on Windows, and there this extension's file tools go wrong in three ways: a path written the way Git Bash writes it, such as `/c/repo/a.ts`, isn't found or makes a stray file; `find` finds nothing for a pattern with a slash; and changing a file by other capital letters renames it. This arc fixes those three, runs the file-tool tests on a real Windows machine for every change, says in the README that Windows is supported as best effort, and releases 0.34.0.

## Destination
On native Windows, `read`, `write`, `edit`, `ls`, `find`, `grep` and `ast_search` open, create and find the files Pi 1.11.0's own tools do, a Windows job in `pi-compatibility` checks it on every push and PR, Windows is best effort by ruling 0011, macOS and Linux behave as before, and it ships as 0.34.0.

## Done when
- [ ] The `pi-compatibility` workflow runs a `windows` job on `windows-latest` for each push and PR, holding `tests/pi-host-windows-paths.test.ts`, `tests/pi-host-path-parity.test.ts`, `tests/path-spelling-anchors.test.ts`, `tests/find-path-pattern.test.ts` and `tests/find-cwd-paths.test.ts`, and `scripts/pr-checks` exits 1 on a PR whose `windows` job failed (verified on GitHub Actions) — verified by `git grep -n 'windows-latest' -- .github` and `gh run list --workflow pi-compatibility.yml` (ran at shape: the `git grep` printed nothing; in the trial run 51232487894 the last three files had 3, 9 and 4 tests red and the parity file 71)
- [ ] On Windows, a path as `/c/…`, `/mnt/c/…`, `/cygdrive/c/…` or `~\…` makes `read`, `write`, `edit`, `ls`, `find` and `grep` open or create the file Pi's own tool does, with no stray file at the drive's root, `ast_search` and `edit`'s `from_path` the same one, and a `bash` command changing a file by such a path marks its earlier read stale — verified by `npm test -- tests/pi-host-windows-paths.test.ts` in the `windows` job (ran at shape: no such file, it is what the arc builds; the trial: 30 of 36 calls differed from Pi's, `write` left `C:\c\Users\…\a.ts`)
- [ ] On Windows, `find` with `src/*.ts`, `src\*.ts`, `**/a.ts` and an absolute pattern finds what Pi's own does, with `fd` and without it — verified by `npm test -- tests/find-path-pattern.test.ts tests/pi-host-windows-paths.test.ts` in the `windows` job (ran at shape: the first green on macOS, 9 of 20 red in the trial; the second not found)
- [ ] On Windows, `edit` and `write` of `SRC/A.TS` leave `src/a.ts` under its own name, as Pi's do — verified by `npm test -- tests/pi-host-windows-paths.test.ts` in the `windows` job (ran at shape: not found; the trial: both left `src/A.TS`)
- [ ] macOS and Linux behave as before — verified by `npm test && npm run typecheck` (ran at shape: 648 files, 2794 passed, 3 skipped, `typecheck` clean; it guards what must stay)
- [ ] The README says Windows is best effort: the file-tool tests run there in CI, other problems are fixed as reported — verified by `git grep -n 'best effort' -- README.md` (ran at shape: printed nothing)
- [ ] 0.34.0 is released: the version is 0.34.0, its `[0.34.0]` CHANGELOG entry names the three Windows fixes and the best-effort support, and `pi-compatibility`, its `windows` job included, is green on the release commit (verified on GitHub Actions) — verified by `npm test -- tests/package-version.test.ts tests/package-changelog.test.ts` and `gh run list --workflow pi-compatibility.yml` on the release commit (ran at shape: `package.json` version `0.33.0`)

## Now
Slice 2 (Drive paths open the right file) is active on `windows-best-effort/02-drive-paths`. Next action: push its cases red in the `windows` job, then build the rule in `src/path-utils.ts`.

## Design
- **Chosen:** three Windows-only branches, each where the rule already lives: `expandPath` in `src/path-utils.ts` takes Pi 1.11.0's drive-path rule (`normalizeWindowsShellPath`, `dist/utils/paths.js:90`, not exported) and `~\`, so every tool gets it; `src/find.ts` turns `\` into `/` in a pattern and, for one holding a slash, lists by `fd` and matches in Node, as its `regex` search and Pi's own `find` do; `writeFileAtomically` in `src/fs-write.ts` renames onto the name the disk holds. The `windows` job runs five named test files.
- **Other:** on Windows register only `read`, `edit`, `write` and `ast_search`, leaving `ls`, `find` and `grep` to Pi, its job running the whole suite less a list of files known to fail.
- **Simpler by reader load:** the chosen. The other deletes the `find` bug, but "which tools does a session have?" would then depend on the platform, in the prompts, hints and docs too, the path and rename bugs would still need their branches, and a skip list of 41 files makes each new test a Windows test.

## Seams
- Each registered tool's `execute` beside the selected host's own tool on the same tree, on Windows → `tests/pi-host-windows-paths.test.ts`
- The drive-path rule, a string to a string → a test of `src/path-utils.ts` that runs on every platform
- `find`'s `execute`, with `fd` and without → `tests/find-path-pattern.test.ts`, `tests/find-cwd-paths.test.ts`
- `.github/workflows/pi-compatibility.yml` → GitHub Actions runs, `scripts/pr-checks`
- `CHANGELOG.md` and `package.json` version → `tests/package-changelog.test.ts`, `tests/package-version.test.ts`
- Real artifact: the extension loaded by Pi 1.11.0's own loader on `windows-latest`, no model in it; on macOS `AGENTS.md` § Prove's drive

## Slices
1. **File-tool tests run on Windows** — delivers the `windows` job in `pi-compatibility` with `fd` and `rg`, `tests/pi-host-windows-paths.test.ts` holding the forms that match Pi today (relative by `/` and `\`, `C:\`, `C:/`, `file://`, a CRLF file edited by anchor), the other four files green there but for the cases slices 2 (Drive paths open the right file) and 3 (Path patterns find files on Windows) fix, each of those named in a skip, and the README's best-effort line · proof: done-when checks 1 and 6; a pushed commit breaking one test turns the job red and `pr-checks` exits 1, then its revert green · blocked-by — · status done
   The `windows` job runs the five files with checksummed `rg` 15.1.0 and `fd` 10.5.2; the parity file's setup moved to `tests/helpers/pi-host-tools.ts`; no `src/` change · deviation: the deliberate break was in `src/path-utils.ts`, Windows only, rather than in a test, so the Linux jobs stayed green beside it · on GitHub Actions the five files 195 passed, 13 skipped, 11 of them slices 2 (Drive paths open the right file) and 3 (Path patterns find files on Windows)'s and 2 with no Windows meaning, where the trial had 87 red; file URLs broken on Windows: 28 red, `pr-checks` exit 1 (run 51240138203), reverted: exit 0 (run 51241230427); macOS `npm test` 648 files, 2796 passed, 40 skipped, 37 of them the Windows cases, `typecheck` clean; review both axes, three mediums fixed · #383
2. **Drive paths open the right file** — delivers Pi's drive-path rule and `~\` in `expandPath`, a `bash` target in `src/bash-command-state.ts` read by it too, and `tests/find-cwd-paths.test.ts`'s `~` skip gone · proof: done-when check 2, its cases pushed first and red in the `windows` job, then green · blocked-by 1 · status active
   **Plan.** Goal: done-when check 2, and macOS and Linux as before.
   - Assumptions: Pi 1.11.0's `normalizeWindowsShellPath` (`dist/utils/paths.js:90`) and its `~\` line (`:108`) are the whole rule, copied with nothing extra, so `/x` means drive `X:` as in Pi; Pi's bash on the runner is Git Bash (slice 1 (File-tool tests run on Windows)'s job ran `rm` through it); bash drops an unquoted backslash and keeps a quoted `~` literal, so no command names a home file by `~\`, which a test on the runner shows.
   - Reach, from `git grep -nE 'findPath\(|resolveToCwd\(|expandPath\(|isAbsolute\(|homedir\('` over `src` and `index.ts`: change `expandPath` in `src/path-utils.ts` and `normalizeShellTarget` in `src/bash-command-state.ts` (its `cd` too). Through `expandPath`, unchanged: `src/read.ts`, `src/write.ts`, `src/edit.ts` (`from_path` too), `src/ls.ts`, `src/find.ts` (its `~` entry's `./`), `src/grep.ts`, `src/sg.ts`, `src/pending-diff-preview.ts`, `src/tui-render-utils.ts`, `index.ts:216`. Excluded: `src/nu.ts`, `src/hashline-settings.ts`, `src/persistent-map-cache.ts` (their own folders), `src/find.ts`'s pattern (slice 3 (Path patterns find files on Windows)). Tests: `tests/pi-host-windows-paths.test.ts`, a new `tests/path-utils.test.ts`, `tests/find-cwd-paths.test.ts`'s skip, the `session` helper moved from `tests/path-spelling-anchors.test.ts` to `tests/helpers/tool-session.ts` for both. Docs: none name path forms; the CHANGELOG entry is slice 5 (Release 0.34.0)'s.
   - Behaviors, red first in the `windows` job: each tool by `/c/…`, `/mnt/c/…`, `/cygdrive/c/…`, `~\…` (expected: Pi's own tool on the same tree); `ast_search` and `from_path` by them (expected: the file `C:\` opens); a read staled by `bash` on `/c/…`, by `cd /c/…` too; `find`'s `~` entry. On every platform: the rule's strings (expected: literals, and the host's own function). Pins: off Windows `/c/a.ts` and `~\a.ts` stay as written; an anchored edit by a form needs no re-read once the target resolves.
   - Proof: the cases pushed first, red in the `windows` job; then green there; `npm test && npm run typecheck`; a macOS drive of `read` and `edit` by `~/` and a relative path.
3. **Path patterns find files on Windows** — delivers `\` read as `/` in a `find` pattern on Windows and a pattern with a slash matched in Node there, with slice 1 (File-tool tests run on Windows)'s `find-path-pattern` skips gone · proof: done-when check 3, red then green in the `windows` job · blocked-by 1 · status next
4. **Files keep their letter case** — delivers `writeFileAtomically` renaming onto the name the disk holds · proof: done-when check 4, red then green in the `windows` job; done-when check 5 · blocked-by 1 · status next
5. **Release 0.34.0** — delivers the version bump to 0.34.0 (`package.json`, `package-lock.json`) and a dated `[0.34.0]` `CHANGELOG.md` entry · proof: done-when check 7, `npm pack --dry-run --ignore-scripts` · blocked-by 1, 2, 3, 4 · status next

## Not yet specified
- `grep` and `ast_search` print `src\a.ts` on Windows where Pi's `grep` prints `src/a.ts` (the trial): the tools take either, but an unquoted `src\a.ts` in Git Bash loses its backslash; act if it turns up in use.

## Out of scope
- The whole suite green on Windows: 209 of 2785 tests failed there in the trial, 130 in `tests/pi-host-path-parity.test.ts` and `tests/bash-command-state.test.ts`, mostly names Windows forbids and POSIX paths expected.
- PowerShell, a Windows terminal's display, and Pi inside WSL, which runs as Linux.
- A model driving the tools on Windows: CI holds no provider key.
- Another letter case of a read file's name asking for a re-read: accepted at slice 3 (Other spellings find the file) of pi-1-11-host (Pi 1.11.0 is the one tested host).
- pi-1-11-host's other follow-ups on these files: Linux casefold keys, the `from_path` preview, the `decomposedKeys` cut.
- `npm publish`: the owner runs it.

## Decisions
- [0005 One tested host](../decisions/0005-one-tested-host.md)
- [0011 Windows is best effort](../decisions/0011-windows-best-effort.md)
- The trial, 2026-12-22: 74 of 108 calls on `windows-latest` matched Pi's own, three bugs behind the rest and the empty `find` results (run 51232487894, local branch `proto/windows-ci` `63d73544`).
- Owner, 2026-12-22 (chat): support Windows as best effort; a failing `windows` job blocks the merge; copy Pi 1.11.0's behavior with nothing extra; ship as 0.34.0.
- From pi-1-11-host's follow-ups, the drive paths; from pi-1-9-host (Pi 1.9.0 is the one tested host)'s, `find`'s backslash globs, seen twice (`af002368`).
