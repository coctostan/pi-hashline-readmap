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
Slice 1 (File-tool tests run on Windows) is active on `windows-best-effort/01-windows-job`. Next action: build it.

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
1. **File-tool tests run on Windows** — delivers the `windows` job in `pi-compatibility` with `fd` and `rg`, `tests/pi-host-windows-paths.test.ts` holding the forms that match Pi today (relative by `/` and `\`, `C:\`, `C:/`, `file://`, a CRLF file edited by anchor), the other four files green there but for the cases slices 2 (Drive paths open the right file) and 3 (Path patterns find files on Windows) fix, each of those named in a skip, and the README's best-effort line · proof: done-when checks 1 and 6; a pushed commit breaking one test turns the job red and `pr-checks` exits 1, then its revert green · blocked-by — · status active
   - **Goal:** done-when 1 and 6: a `windows` job on each push and PR runs the five named files, a failure in it makes `pr-checks` exit 1, and the README says Windows is best effort.
   - **Assumptions:** `rg` 15.1.0 and `fd` 10.5.2 come from their GitHub releases by checksum, as the Ubuntu job's `rg` does; the trial's `fd` was 10.5.2 too, so the cases of slice 3 (Path patterns find files on Windows) are red with it. Git's `autocrlf` stays at the runner's default, a stock Windows checkout, unless a test fails for it. The forms a later slice fixes stay out of the new file: its slice adds them red. macOS and Linux skip the new file, as nothing there writes `C:\`.
   - **Reach** (the trial's `vitest.json`, 87 red in the four files, each read): `.github/workflows/pi-compatibility.yml`: the job. `tests/pi-host-path-parity.test.ts`, 71 red, all the test's own: `filesIn` keys by `\`; `50% #1?.txt`, a name Windows forbids; `HOME`, which Windows calls `USERPROFILE`; and the file standing where a folder is typed, which Windows reports as `ENOENT`, so Pi's own lookup goes on there and the test expects that of both. `tests/path-spelling-anchors.test.ts`, 3 red, the test's own: `dir.split("/")`, `HOME`, and `bash` started under a claimed `darwin`. `tests/find-cwd-paths.test.ts`, 4 red: the outside path expected with `\` where `find` prints `/`, the test's own; the `~` entry, a skip for slice 2 (Drive paths open the right file). `tests/find-path-pattern.test.ts`, 9 red, skips for slice 3 (Path patterns find files on Windows). `tests/pi-host-windows-paths.test.ts`: new. `tests/helpers/`: the parity file's setup (host, tools, trees) moves to a helper both files import. `README.md`: the line, and as many words cut, since `tests/readme-content.test.ts` caps its prose at 1250 and it holds 1249. `AGENTS.md` § Host compatibility: the job. Excluded: `docs/pi-host-api-audit.md:113` and `docs/nu-deprecation.md:56` name the npm matrix and the Nu assertions, unchanged; `CHANGELOG.md` is for slice 5 (Release 0.34.0); no `src/` change.
   - **Helper, two designs:** a module of the setup both files import, or the Windows cases inside the parity file under `runIf`. The first: done-when 2 to 4 name the Windows file, and copying 45 lines would leave two setups to keep alike.
   - **Behaviors**, each beside Pi's own tool on the same tree at test time, its result the expected value: `read`, `ls`, `find`, `grep`, `edit` and `write` by each of the five forms reach the file Pi's does and change nothing else; a CRLF file edited by anchor keeps its CRLF, as Pi's `edit` leaves it. All pins: the trial saw them match. No red is due but the broken commit's.
   - **Proof:** the job green on the branch, its log showing the five files and the skips by name; a pushed commit breaking one test of `tests/pi-host-windows-paths.test.ts`, `scripts/pr-checks` exiting 1 on it, the revert exiting 0; `npm test && npm run typecheck` on macOS; `git grep -n 'best effort' -- README.md`. No drive: no runtime code changes.
2. **Drive paths open the right file** — delivers Pi's drive-path rule and `~\` in `expandPath`, a `bash` target in `src/bash-command-state.ts` read by it too, and `tests/find-cwd-paths.test.ts`'s `~` skip gone · proof: done-when check 2, its cases pushed first and red in the `windows` job, then green · blocked-by 1 · status next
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
