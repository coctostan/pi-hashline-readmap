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
Slices 1 (File-tool tests run on Windows), 2 (Drive paths open the right file), 3 (Path patterns find files on Windows) and 4 (Files keep their letter case) are done; slice 5 (Release 0.34.0) is active on branch `windows-best-effort/05-release-0-34-0`. Next action: build it by its plan.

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
2. **Drive paths open the right file** — delivers Pi's drive-path rule and `~\` in `expandPath`, a `bash` target in `src/bash-command-state.ts` read by it too, and `tests/find-cwd-paths.test.ts`'s `~` skip gone · proof: done-when check 2, its cases pushed first and red in the `windows` job, then green · blocked-by 1 · status done
   `expandPath` takes `/c/…`, `/mnt/c/…`, `/cygdrive/c/…` and `~\…` on Windows, and a `bash` target takes the drive paths, one holding a `~` inside (`RUNNER~1`) too; the session helper moved to `tests/helpers/tool-session.ts` · deviation: none; Git Bash has no `/mnt/c` or `/cygdrive/c` and drops `~\`'s backslash (measured on the runner), so there only `/c/…` can change a file · `windows` job: 46 of the pushed cases red (run 51345423528), then green, and 4 red for the `~` inside (run 51346619405), then 251 passed, 11 skipped, 9 of them slice 3 (Path patterns find files on Windows)'s (run 51346645150); 4 mutations of the rule each red; macOS `npm test` and `typecheck` clean, a live drive of `read`, `edit` and `bash` as before; review both axes, one high fixed · #384
3. **Path patterns find files on Windows** — delivers `\` read as `/` in a `find` pattern on Windows and a pattern with a slash matched in Node there, with slice 1 (File-tool tests run on Windows)'s `find-path-pattern` skips gone · proof: done-when check 3, red then green in the `windows` job · blocked-by 1 · status done
   On Windows `find` reads `\` as `/` and matches a pattern holding a slash with `minimatch` 11.0.13, Pi's own matcher at Pi's version and options; the fd listing behind it and behind `regex` searches streams, keeps a name such as `..cache`, and reports an fd that fails or is killed · deviation: a new dependency, `minimatch`, the owner's answer to the stop below, after `picomatch` misread number ranges; `regex` searches on macOS and Linux share the listing, so there too one past 10 MiB is no longer cut · `windows` job: 37 of the pushed cases red (run 51355604956), then 312 passed, 4 skipped, none of them this slice's (run 51374065405); each condition of the listing mutated red; macOS `npm test` 649 files, 2825 passed, `typecheck` clean, a live drive of three `find` calls; review both axes, six highs fixed · #385
4. **Files keep their letter case** — delivers `writeFileAtomically` renaming onto the name the disk holds · proof: done-when check 4, red then green in the `windows` job; done-when check 5 · blocked-by 1 · status done
   On Windows `writeFileAtomically` renames onto the last part of the file's real path, in the same folder, when both names are one file, else onto the path as typed; a short name (`LONGFI~1.TS`) keeps the long one too · deviation: four cases the runner can't hold (a mapped drive, a drive with no real path, two races) are mocked in `tests/fs-write-permissions.test.ts`, outside the arc's Seams · `windows` job: the two rename cases red (run 51385534532), then 315 passed, 4 skipped, none of them this slice's (run 51387147718); three mutations each red; macOS `npm test` 649 files, 2829 passed, `typecheck` clean, a live drive of `edit` and `write` as before; review both axes, two highs fixed, one kept: a write goes on when another process swaps the file mid-write, as on `main` · #386
5. **Release 0.34.0** — delivers the version bump to 0.34.0 (`package.json`, `package-lock.json`) and a dated `[0.34.0]` `CHANGELOG.md` entry · proof: done-when check 7, `npm pack --dry-run --ignore-scripts` · blocked-by 1, 2, 3, 4 · status active
   Goal: done-when check 7: version 0.34.0, a `[0.34.0]` entry naming the three Windows fixes and the best-effort support, `pi-compatibility`, its `windows` job included, green on the release commit.
   Assumptions: the entry is dated the day it lands, 2026-12-23; it tells a user what differs from 0.33.0, so the CI job and test helpers get no line of their own; what changed off Windows (a `regex` `find` with `fd`) gets its own lines; no source change.
   Reach: `package.json` `version`; `package-lock.json` `version` and `packages[""].version`; `CHANGELOG.md` `[0.34.0]`. Looked at, unchanged: `README.md`, `AGENTS.md`, `docs/`, `prompts/`, `src/`, `tests/`, `scripts/` and `.github/` name no 0.33.0 (`git grep`); `README.md:21` already holds the best-effort line.
   Behaviors: Pi's changelog parser finds the entry for `package.json`'s version (expected value: that version; `tests/package-changelog.test.ts`, red with the bump alone); package and lock carry one version (`tests/package-version.test.ts`, a pin). Each line's expected value: the Evidence of #384, #385 or #386, and the diff of `src/` since 0.33.0 (`a458dfc1`); the off-Windows `find` lines are run on 0.33.0's code and this branch.
   Proof: both release tests, red then green; Pi 1.11.0's `getNewEntries` from 0.33.0 gives 0.34.0 alone; `npm pack --dry-run --ignore-scripts` names 0.34.0; `npm test && npm run typecheck`; checks 1 and 6's `git grep`s; a live drive on Pi 1.11.0; the `windows` job green on the PR, and after the merge `pi-compatibility` green on the merge commit.

## Not yet specified
- `grep` and `ast_search` print `src\a.ts` on Windows where Pi's `grep` prints `src/a.ts` (the trial): the tools take either, but an unquoted `src\a.ts` in Git Bash loses its backslash; act if it turns up in use.
- From slice 2: for a file in a folder named `~` in the cwd, `grep`, `ast_search` and `write` print `~/a.ts`, which the file tools take as the home folder's, where `find` prints `./~/a.ts`; so on macOS and Linux today, and on Windows since the `~\` form opens home (read in `cwdDisplayPath`, not run).
- From slice 2: on macOS and Linux a `bash` command changing a file with a `~` inside its name (`rm a~1.ts`) leaves its earlier read fresh, since `src/bash-command-state.ts` skips any `~`; Windows now skips only a leading one.
- From slice 3: outside a git repo `find` with `fd` lists what a `.gitignore` names, on every platform, where Pi passes `--no-require-git` and `find` without `fd` leaves it out (seen with `fd` alone on macOS).
- From slice 3: a `find` pattern run by `fd`'s own glob (one with no slash, or any off Windows) still misses names that begin with two dots, such as `..cache/a.ts`, and cuts a listing past 10 MiB without saying so (read in `findWithFd`, not run).
- From slice 3: without `fd` on macOS and Linux `find` reads a path pattern with `picomatch`, so `app/(auth)/*.ts` finds `app/auth` and `f{1..10}.ts` misses `f10.ts`; `minimatch`, now a dependency, could serve there too.
- From slice 3: `minimatch` is pinned to the version the locked Pi uses; move the pin when the lock moves.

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

## Stops
- slice 3 (Path patterns find files on Windows) · 2026-12-23 · answered 2026-12-23: 1
  why: a dependency change: matching patterns exactly as Pi does needs its matcher, `minimatch`; our `picomatch` misread number ranges, and the review found three more high mismatches in the fix
  needs: whether `package.json` may take `minimatch` as a dependency
  1. Add `minimatch` 11.0.13, the version Pi uses, for path patterns on Windows → swap it in on the branch, cut the hand-written range and escape rules, fix the two other findings, then land
  2. Keep `picomatch` and correct the range rules by hand → fix stepped letters and negative padded numbers, leave ranges over 100,000 numbers as a kept high, fix the two other findings, then leave the PR for the owner to merge
