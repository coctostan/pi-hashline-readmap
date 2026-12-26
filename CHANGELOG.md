# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

### Fixed

- An install from git, `pi install git:github.com/coctostan/pi-hashline-readmap`, loads the extension. Since the bundle came in (#232), such an install never built `dist/index.js`, and Pi loaded nothing without saying so. `esbuild` is now a regular dependency, about 10 MB, and an install whose build fails now fails too (#376, reported by @llehouerou; #393, by @BalderSKY).

## [0.34.1] - 2026-12-23

### Fixed

- A `regex` `find` that runs `fd` keeps a file's name whole when it holds a carriage return or a Unicode line or paragraph separator. 0.34.0 split such a name, listing files that don't exist and missing the real one. One of these, or a space, at a name's end is now kept too, where every version dropped it (#388).

## [0.34.0] - 2026-12-23

Native Windows is now supported as best effort, and there the file tools open, create and find the files Pi 1.11.0's own tools do: a path written as Git Bash writes it works, `find` takes a pattern with a slash, and a changed file keeps the letter case of its name.

### Added

- Native Windows is supported as best effort: the file-tool tests run on Windows in CI, and other problems are fixed as they are reported (#383).

### Changed

- `find` depends on `minimatch` 11.0.13, the matcher and version Pi 1.11.0 uses, for a glob with a slash on Windows (#385).
- On every platform, a `regex` `find` that runs `fd` answers with an error when `fd` fails without listing anything or is killed, where some of these gave no matches or a list cut short (#385).

### Fixed

- On Windows a drive path as Git Bash, WSL or Cygwin writes it, `/c/repo/a.ts`, `/mnt/c/repo/a.ts` or `/cygdrive/c/repo/a.ts`, and a home path with a backslash, `~\repo\a.ts`, name the same file as `C:\repo\a.ts` or `~/repo/a.ts` in every file tool and in `edit`'s `from_path`. Before, the file wasn't found, and `write` made a stray one, such as `C:\c\repo\a.ts` (#384).
- On Windows a `bash` command that changes a file by such a drive path, or by a path with a `~` inside a name, as in `RUNNER~1`, marks the file's earlier read stale (#384).
- On Windows `find` finds the files for a glob with a slash, `src/*.ts`, `**/a.ts` or an absolute one, and reads `\` in a glob as `/`, so `src\*.ts` finds the same. Before, one with `\` found nothing, and with `fd` installed neither did one with `/` (#385).
- On Windows `edit` and `write` keep a file's name as it is on disk when the path has other capitals or is its short name: `SRC/A.TS` changes `src/a.ts`, where it also renamed the file to `A.TS` (#386).
- On every platform, a `regex` `find` that runs `fd` lists files in a folder whose name begins with two dots, such as `..cache/a.ts`, and searches a listing past 10 MiB to its end, where it left both out without saying so (#385).
## [0.33.0] - 2026-12-22

Pi 1.11.0 is now the one tested host, and the file tools resolve a path as its own do: as written first, then by the spellings a model can't see or type, such as the narrow no-break space in a macOS screenshot's name. `@src/a.ts` no longer means `src/a.ts`.

### Added

- A name no file has as written finds the file by Pi 1.11.0's other spellings, in its order: a narrow no-break space (U+202F) before `AM.` or `PM.`, as in `Shot 1.02 PM.txt`, decomposed accents (NFD), a curly apostrophe, then plain spaces for Unicode ones. Before, only the last was tried, and macOS itself takes both accent forms; for the others `read`, `edit` and its `from_path`, `ls`, `find` and `ast_search` answered not found, and `grep` printed its matches without anchors. `edit`'s result names the spelling found, and the terminal's file links and `edit` preview follow it. `write` tries no other spelling and creates the name as written (#380).
- A `file://` URL opens its file in every file tool, `write` included (#380).

### Changed

- The extension is developed and tested against exactly one Pi host, Pi 1.11.0, which `package-lock.json` locks; Pi 1.9.0 is no longer tested. Peer ranges stay `"*"` (#378).
- Breaking: a path is used as written, as Pi 1.11.0 uses it. A leading `@` is part of the name, so `@src/a.ts` no longer opens `src/a.ts`, and `@types/a.ts` opens that file where it answered not found. A Unicode space stays too: `write` creates `会議　メモ.md` under that name, where it put a plain space in it. A leading `~` still means the home folder (#379).
- `edit`'s `from_path` is used as written, spaces at its ends included, where they were trimmed and could name another file; an empty one still means the edited file (#379).
- `find` prints an entry starting with `@` as it is, `@scope/at.md`, where it put `./` before it; one starting with `~` keeps its `./` (#379).

### Fixed

- Anchors and freshness follow the file opened by any of these spellings: a file read by one is edited by another, where that found no file or asked for a re-read, and a change by either marks the earlier read stale. A link's name or another letter case still counts as another file (#380).
- A `copy_lines` or `move_lines` whose `from_path` names the edited file has its anchors checked as that file's: when an earlier edit moved their line and an identical one now sits at the old number, the call is refused, where it took that other line (#379).
- A `move_lines` whose `from_path` reaches the edited file by a symlink or another letter case moves the lines within it, where the call hung with the move half written, and so does one by a hard link, where the moved lines were lost (#380).
- The pending preview shows the change for a `~` path or a `file://` URL, where it showed none, and under a symlinked cwd a `../` path no longer previews a file other than the one the tool will change (#380).

## [0.32.0] - 2026-12-10

Pi 1.9.0 is now the one tested host. The codemode docs describe tool discovery through Pi 1.9.0's `api()` and its `<codemode>` prompt section.

### Changed

- The extension is developed and tested against exactly one Pi host, Pi 1.9.0, which `package-lock.json` locks; Pi 1.8.0 is no longer tested. Peer ranges stay `"*"` (#369).
- `docs/codemode-recipes.md`, `docs/codemode-verification.md`, `docs/structured-output.md` and `docs/tool-metadata.md` describe codemode discovery through Pi 1.9.0's `api()` and `<codemode>` prompt section, whose `inlineBudget` defaults to 0; the discovery recipe calls `api("read")` and `api({ query })`, and the claim of a 3000-token inline declaration budget is gone (#371).

## [0.31.0] - 2026-12-05

Pi 1.8.0 is now the one tested host. Grep's and ast_search's expanded terminal view name a file outside the cwd by its absolute path, as their model-facing text does since 0.30.0.

### Changed

- The extension is developed and tested against exactly one Pi host, Pi 1.8.0, which `package-lock.json` locks; Pi 1.7.0 is no longer tested. Peer ranges stay `"*"` (#362).
- The file list in `grep`'s and `ast_search`'s expanded terminal view names a file outside the cwd by its absolute path, where it read `../`-relative; a file inside the cwd keeps its cwd-relative path (#364).

## [0.30.0] - 2026-12-03

Scripts get the failures a tool probe found as coded values: a malformed `edit` anchor and a failed `grep` resolve under `errorMode: "value"` where they threw. `read`'s `bundle: "local"` survives an ambiguous name, a markdown section spans its subsections, and `ast_search` and `write` name a file outside the cwd by its absolute path.

### Added

- `edit` returns `invalid-anchor` for an anchor that is not `LINE:HASH` (`"abc"`, `"after line two"`) or names line 0, in `set_line`, `insert_after`, `replace_lines` and `copy_lines`, and writes nothing; under `errorMode: "value"` a script gets `{ ok: false, error: { code: "invalid-anchor" } }` where the call threw. Without value mode the message is unchanged (#355).
- `grep` returns `path-not-found` for a missing path and `invalid-params-combo` for a regex or glob ripgrep can't parse, the regex message still ending in its `literal: true` hint; under `errorMode: "value"` these resolve as values where the call threw. Other rejections, an abort among them, still throw (#356).
- `read` with `bundle: "local"` leaves a referenced name that matches several symbols out of the local support and names it in a `bundle-ambiguous-names` warning, in `warnings` and `bundle.warnings`; a bundle with no support reads `## Local support` then `[No local support found]`, where the heading stood empty (#357).

### Changed

- `bundle: "local"` no longer falls back to a plain read with a `bundle-context-unavailable` warning when a name is ambiguous; it returns the bundle without that name (#357).
- `ast_search`'s `--- <path> ---` header and `write`'s `Wrote <path>` text and value `path` name a file outside the cwd by its absolute path, as `grep` does, where they read `../`-relative; a file inside the cwd keeps its cwd-relative path (#360).

### Fixed

- A markdown heading's symbol range now runs to the line before the next heading at its level or higher, so `## Usage` includes its `### Basic` and `### Advanced` subsections, where it ended before the first of them. The markdown mapper's `MAPPER_VERSION` is 2, so cached maps with the old ranges are dropped (#359).

## [0.29.0] - 2026-11-29

Pi 1.7.0 is now the one tested host. `find` reads a pattern containing `/` from `path`, as Pi's own find does since 1.6.0, where it found nothing.

### Changed

- The extension is developed and tested against exactly one Pi host, Pi 1.7.0, which `package-lock.json` locks; Pi 1.5.2 is no longer tested. Peer ranges stay `"*"` (#352).
- `bash`'s description names `full_output_error` beside `full_output_path`, the field Pi 1.7.0's bash result carries when saving the full output failed; a script's values are unchanged (#352).
- A `find` glob containing `/` matches the path from `path`, as Pi 1.6.0's find matches it: `src/*.ts` finds `src/a.ts` but not `pkg/src/b.ts`, `**/src/*.ts` finds both, `src/**` finds what is under `src` but not `src` itself, a leading `./` is dropped and an absolute pattern matches as given; entries still print from the cwd. Such a pattern answered `No files found` with a hint to scope `path` instead; the hint is gone. A glob without `/` still matches basenames at any depth, and `regex: true` still matches basenames (#353).
- An all-lowercase `find` glob ignores case without fd too, as it did with fd and as Pi's find does, where the fallback walker matched case; a glob with an uppercase letter still matches case (#353).
- `find`'s `pattern` description reads `Glob relative to path; JS regex when regex`, and `grep`'s `glob` description `Glob relative to path`, where it read `Glob filter` (#353).
- The npm package no longer ships the benchmark run records under `docs/tool-ab-*/` (284 KB on disk); `docs/tool-cost.md` links them on GitHub instead (#344).

## [0.28.2] - 2026-11-15

Anchors stay exact after Hashline's own changes: an anchor read before an own `write` follows its line however far the write moved it, a cross-file `move_lines` marks its source's earlier read stale, and an own `write` run beside another call in a codemode `Promise.all` leaves its file fresh. Changes the extension didn't make still expire a file's freshness.

### Fixed

- An own `write` run in parallel with another tool call, such as in a codemode `Promise.all`, could leave its file expired at the next turn, so an `edit` with the write's anchors failed `file-not-read`; it noted the file fresh under a guessed event id that a sibling result could take. Freshness is now a set of paths: a successful own `edit` or `write` marks its file fresh at its own call, and a change the extension didn't make (a mutating `bash` command, a failed post-edit verification, a `write` that shows no anchors) expires it at its own result (#340).
- After an own `write` over a file, an anchor from before the write failed `hash-mismatch` when its line moved more than 20 lines, and landed silently on the wrong line when its old number now held identical content. `edit` now remaps an old anchor whose line the write kept to the line it moved to, with a note, and refuses one whose line the write changed or removed with `hash-mismatch` and fresh rows; an anchor the write itself shows names the write's row (#341).
- A cross-file `move_lines` left the source file's earlier read looking current: its context-hygiene event named only the target. It now names each source too, so the source's earlier read is marked stale at the next turn; the source stays fresh, and an anchored `edit` of it with that read's anchors still lands, remapped where its line moved (#342).

## [0.28.1] - 2026-11-14

An `edit` whose `edits` string lacks only an item's closing `}` now applies; Claude Opus 5.5 sent ten such strings, and validation refused each one. The tools otherwise behave as before. The A/B benchmark's workspace cleanup no longer fails under load, and a test pins grep's one-line context gap (#334, #336).

### Fixed

- An array-typed parameter sent as a string that parses as a JSON array once only closing `}` are inserted, such as `edit`'s `edits` with an item's `}` missing, is read as that array: a `}` is inserted wherever `JSON.parse` stops at an item's `{` wanting a property name, or at the closing `]`, until it parses. The text inside each edit is unchanged, and validation and the hash anchors still judge it. A string with any other fault, such as an unclosed string, a trailing comma, a missing `]` or an extra `}`, still fails validation as before (#333).

### Changed

- `buildGrepOutput`'s `native` input is required, and its fallbacks for an absent `native` are gone; the `grep` tool always passed it, so grep's output is unchanged (#335).
- The A/B benchmark's `summary.md` line reads `Pi <version> on <YYYY-MM-DD>; arms …`, the UTC day of the run's `startedAt` (#337).
## [0.28.0] - 2026-11-12

Code nothing used is gone: an `edit` anchor without its line number, a grep formatter only tests called, two shell-parser fields nothing read and a host call one comparison replaces. The tools behave as before, except that an anchor missing its line number is refused. Tests no longer name the package version, and the Nu temp-file test no longer fails on another test's leftover file (#325, #331).

### Changed

- An `edit` anchor of digits alone past the end of the file fails with `Line N does not exist (file has M lines). Re-read the file for current anchors.`, the message a numbered anchor past the end already got (#326).

### Removed

- Breaking: `edit` anchors without their line number: a bare hash or `HASH|content` (`"abc"`, `"abc|text"`), in any anchor field, writes nothing and fails with `Invalid line reference "<anchor>". Expected "LINE:HASH" (e.g. "5:abc").`, where it once edited the one line carrying that hash. `HASH|` prefix stripping in `new_text` stays (#326).
- `formatGrepOutput` (`src/grep.ts`), which only tests called; its cases moved to `buildGrepOutput`, the formatter the `grep` tool uses (#327).
- The `inSubstitution` and `feedsPipe` fields of the bash command parser's `SimpleCommand`, which nothing read (#328).
- `read`'s call to the host's `truncateLine`: `truncateDisplayLine` compares a line's length with the cap itself, as `truncateLine` did (#329).
- `docs/structured-output.md`'s repeat of the `HASHLINE_TOOL_PTC_POLICY` removal, which `docs/integrations.md` states (#330).
## [0.27.0] - 2026-11-11

Three near-miss calls now recover in one step: `edits` sent as a JSON string applies, an anchor of digits alone shows that line's anchor, and a regex ripgrep cannot parse points at `literal: true`. No safety refusal loosens.

### Added

- A `grep` whose pattern ripgrep cannot parse fails with ripgrep's error text whole, followed by a hint to pass `literal: true` to search for the characters as written. A pattern using look-around (`(?=`, `(?!`, `(?<=`, `(?<!`) is also told that ripgrep has none and that this tool cannot enable `--pcre2`. Any other grep error is unchanged (#323).

### Changed

- An array-typed parameter sent as a string holding a JSON array, such as `edit`'s `edits`, is read as that array before validation, where it failed with `edits.0: expected object, got string`; any other string, a JSON object's included, still fails validation as before. `edit`'s own `edits`-string parser (#208), which validation always ran ahead of, is gone (#322).

### Fixed

- An `edit` anchor of digits alone, with or without a trailing colon (`"49"`, `"37:"`), in any anchor field, is a line number missing its hash: it writes nothing and the error shows that line's current `LINE:HASH|text`, so the retry needs no re-read, or says the line does not exist. It failed as `Invalid line reference` with no row, and digits that matched a hash, such as `"467"`, edited whichever line carried that hash. An anchor at line 0 fails with `Line 0 does not exist: line numbers start at 1` (#321).
## [0.26.0] - 2026-11-11

A running pi keeps the Hashline code it loaded, new sessions included, until `/reload` or a restart; Hashline now says so when that code is older than its files.

### Added

- At a `new`, `resume` or `fork` session start, when a file the running Hashline code came from changed on disk after pi loaded it, Hashline shows one warning naming the changed-file count, the newest file and `/reload`. A source checkout watches `index.ts`, `src/` and `prompts/`; a built package watches `dist/index.js` and `prompts/`. Startup and `/reload` draw none, and a session warns at most once. Only the user sees it, not the model (#316, #318).

### Changed

- The README, AGENTS.md, `docs/integrations.md` and `docs/context-hygiene.md` no longer say a new session picks up edits: they say a running pi keeps its loaded code until `/reload` or a restart (#319).
## [0.25.0] - 2026-11-10

Pi 1.5.2 is now the one tested host. Its grep, which ours wraps, finds files with a `glob` beside `path` and calls a search with exactly `limit` matches complete.

### Changed

- The extension is developed and tested against exactly one Pi host, Pi 1.5.2, which `package-lock.json` locks; Pi 1.5.0 is no longer tested. Peer ranges stay `"*"`. `grep` with `context` now prints the host's context lines as they come, adding only the `--` between separate groups, since Pi 1.5.1 takes context from ripgrep and prints each line once. On Pi 1.5.0 and older, a line where two context windows overlap prints twice, and a match inside another match's window also prints as context; update Pi to fix it (#310, #311).
- `grep`'s `glob` is relative to `path`, as Pi 1.5.1's grep matches it: with `path: "repo"`, `glob: "sub/**/*.ts"` finds `repo/sub/deep/x.ts`, printed from the cwd as before, where on Pi 1.5.0 it found nothing. A cwd-relative glob beside `path` (`glob: "repo/sub/**/*.ts"`) matches nothing. The `grep` guidance says so (#310).
- A `grep` with exactly `limit` matches reports a complete search with no match-limit notice, as Pi 1.5.1's grep reports it; more than `limit` matches still reports `completeness unknown` with the notice. The `grep` guidance says so (#310).
- A codemode script learns `read`'s result fields from its `Codemode:` line, as for every other Hashline tool: it lists all five variants, `{ text, path, range, lines, continuation, warnings } | { text, type: "image", data, mimeType, note } | { text, path, ambiguity } | { text, kind: "notice", warnings } | { text, tool, ok: false, error }`, where it read "a value; `await describeTool("read")` shows its type". The values scripts receive are unchanged (#313).
- `read`'s description ends `lines[i].raw: line text, no anchor.`, so a script takes a line's text from `lines[i].raw` instead of parsing anchored `text` (#314).
## [0.24.0] - 2026-11-10

Four more snags that cost models a call are gone: `read` with a `symbol` takes a stray `offset`, `charLimit` shows the rest of every long line in a range, `find`'s paths work from the cwd, and `edit` drops an old alias that could swallow text.

### Changed

- `charLimit` without `charOffset` caps each displayed line of a plain, `offset`, `limit` or `symbol` read, up to 10,000 characters, instead of failing with `charOffset/charLimit require a positive offset selecting exactly one line`; `charOffset` still selects a one-line window. A truncated line's marker adds `or a range read with charLimit:C`, and the `charLimit` description reads `Chars per line; default 500, max 10000`. `bundle` support lines keep the 500 default (#305).
- `find` names each entry by its path from the cwd, whatever its `path` argument, in the text and in `entries[].path`: with `path: "pkg"` a match prints as `pkg/sub/view.ts`, not `sub/view.ts`, so it passes to `read` or `edit` as-is. An entry outside the cwd keeps its absolute path, and one starting with `@` or `~` prints behind `./` (#306).

### Removed

- `insert_after`'s undocumented `text` alias for `new_text`, from the `edit` schema and parser: `{ new_text: "", text: "x" }` now inserts one blank line, and a sent `text` is ignored like any unknown field (#307).

### Fixed

- `read` with a `symbol` and an `offset` ignores the `offset` and returns the symbol, its text led by `[Read params adjusted: ignored offset N with symbol]`, instead of failing with `Cannot combine symbol with offset`; `limit` still caps the symbol. GLM under strict sampling fills `offset` beside `symbol`, so #290's captured call now works as sent (#304).
## [0.23.0] - 2026-11-09

Four snags that kept costing models a call are gone: `edit` can insert a blank line, `grep`'s file names work from the cwd, `edit` on a missing file says it is missing, and `bash` hints fire only when the command earns them.

### Added

- `bash` output containing `timeout: command not found`, as on macOS, which has no `timeout` command, ends with a hint to set the bash tool's `timeout` parameter (seconds) instead, whatever tools are active (#302).

### Changed

- `grep` names each file by its path from the cwd, whatever its `path` argument, in grouped headers, match lines and `summary: true` output: with `path: "pkg"` a match prints as `pkg/sub/view.ts`, not `sub/view.ts`, and summary lines no longer print absolute paths. A file outside the cwd keeps its absolute path. Anchors and each record's absolute `path` are unchanged; `ptcValue.scopes.groups[].displayPath` follows the printed name (#298).

### Fixed

- `insert_after` with `new_text: ""` (and no non-empty `text`) inserts one blank line after its anchor instead of reporting `No changes made`; an empty file becomes a single newline. `set_line` and `replace_lines` with `""` still delete their lines (#300).
- An anchored `edit` on a path that doesn't exist fails with `file-not-found`, as `File not found: <path> (resolved to <absolute path>)`, instead of `file-not-read` asking for fresh anchors of a file there is nothing to read (#299).
- `bash` anti-pattern hints judge only each pipeline's first command: `echo hi | grep hi` and `npm test | grep x` no longer draw the grep hint, while `grep -rn x src | head` and `cd src && rg x` still do. `scripts/bench/confusion.mjs` scores wrong-tool picks through the same function (#301).

## [0.22.0] - 2026-11-09

Models on providers such as zai's GLM can use `read` again: where they mean "nothing", they send the string `"null"`, and every tool now takes it as an omitted field.

### Fixed

- An optional field sent as the exact string `"null"` acts as omitted, as a real `null` already did, in every tool and at every depth, before the arguments are validated. Since 0.18.0's `strict: "prefer"` sampling, GLM filled every optional field and sent `"null"` for the ones it meant to leave out, so `read` failed validation (`bundle: expected one of ["local"]`) or looked up a symbol named `null` (#290, reported by @AlexKucera). A required field keeps `"null"` as data, so a file named `null` can still be read, and other spellings such as `"NULL"` are kept.

## [0.21.0] - 2026-11-09

A default session no longer declares `ls` and `find`, which this repo's A/B against stock Pi found not worth their context, and keeps `grep`. `bash` hints point only at tools the session has active.

### Changed

- A `bash` anti-pattern hint names only active tools: with `grep` inactive (`--exclude-tools grep`), `rg foo` carries no `Prefer the grep tool` hint, and the same holds for `find`'s file-search hint and the `read` and `edit` hints.
- `ls` and `find` are deferred ([ruling 0008](space/decisions/0008-ls-find-deferred-grep-kept.md)): they stay registered and callable from codemode scripts, and `tool_search` can load them, but a default session no longer declares them, saving about 2.3 KB of context. Name them to turn them on: `--tools +ls,+find` or `"defaultTools": ["+ls", "+find"]`. In this repo's A/B against bash they cost Claude Sonnet input tokens beyond the spread between repeats and won only gpt-6-luna's calls before the first touch. `grep` stays declared ([ruling 0009](space/decisions/0009-grep-kept-bash-grep-anchors-dropped.md)).
- `bash`'s description, snippet and guidelines leave file listing to bash and no longer name `ls` or `find`; `nu`'s guideline drops them too; `read` on a directory points at `ls` only while it is active, else at bash `ls`.
- `node scripts/bench/tool-cost.mjs` measures every registered tool and names those off by default.

## [0.20.0] - 2026-11-04

`bash` output reaches the model as Pi gives it, ANSI codes stripped, plus the hints toward the dedicated tools. The compressors and the context guard kept guessing which lines were noise and dropping lines that mattered, so they are gone.

### Changed

- A `bash` result's text is Pi's own output with ANSI codes stripped, followed by an anti-pattern hint when the command reaches for a dedicated tool and preceded by any doom-loop or context-hygiene notice. Nothing summarizes, reorders or trims it beyond Pi's own truncation, which keeps the last 2000 lines or 50 KB and names its `Full output:` file. `structuredContent` stays Pi's native value.
- Bash context-hygiene diagnostics read the text Pi returns, not a restored full output.
- The `bash` description and `prompts/bash.md` name no compression or context guard.

### Removed (breaking)

- The command-aware compressors (test runners, builds and build tools, Git, linters, Docker, package managers, HTTP clients, transfer tools, `find` listings and the generic truncation) and their `[RTK: compressed …]` notice with its `Original output:` path.
- `PI_RTK_BYPASS=1`, which a command now carries to the shell with no special handling, and the `PI_RTK_SAVINGS=1` savings log.
- The Bash context guard, its preview of oversized output, and the `hashline-bash-original-*` and `hashline-bash-post-rtk-*` temp files it and the compressors wrote.
- The `bashContextGuard` settings section, which a settings file may still hold: it is ignored without a warning. The `PI_HASHLINE_BASH_CONTEXT_GUARD`, `PI_HASHLINE_BASH_CONTEXT_GUARD_MAX_LINES`, `PI_HASHLINE_BASH_CONTEXT_GUARD_MAX_BYTES`, `PI_HASHLINE_BASH_CONTEXT_GUARD_HEAD_LINES` and `PI_HASHLINE_BASH_CONTEXT_GUARD_TAIL_LINES` variables.
- Five `bash` `details` fields, with no stub: `rtkCompaction`, `ptcValue.rtkCompaction`, `compressionInfo`, `bashContextGuard` and `bashOriginalOutput`.
- `docs/bash-output.md`; the README's Bash section points to `prompts/bash.md`.

## [0.19.2] - 2026-11-02

Compressed `bash` output says more truthfully what it dropped: `git log` keeps whole commits, each size-budget cut listed below ends in a marker with the true count and unit, and `details.rtkCompaction` reports `applied` and `truncated` as the compressor acted.

### Fixed

- `git log` keeps whole commits. Past 20 commits it keeps the first 20 with their full bodies and ends `... and N more commits`, with or without `--graph`; output without commit headers (`--oneline`, `--format`) keeps 20 lines and ends `... and N more lines`. Before, it cut lines to 80 characters and counted dropped lines as commits: `git log -3` kept one commit and reported `... and 33 more commits`.
- These size-budget cuts end in a marker naming the true count in its own unit, and the marker sets `details.rtkCompaction.truncated`: `... and N more lines` for `git diff` past 100 output lines (was `... +N more changes`) and `  ... (N context lines)` for its per-hunk context cut, `  ... and N more files` for `git status` (was `... +N more`), `  ... and N more lines` for a long build error (was a bare `...`), `  ... and N more rules` and `  ... and N more files` for the linter's top-10 lists (cut with no marker before), `Total: N entries in M directories` for `find` (was `N files`, counting directories too), and `[... N more lines]` for an HTTP body past 200 lines. In `git diff`, a build error and an HTTP body, a trailing newline no longer counts as a dropped line. Filters that drop only noise set nothing. See the marker table in `docs/bash-output.md`.
- `find` output is summarized past 100 entries rather than 100 lines, and `ls -R` and `tree` output passes through unchanged, since their headers and tree lines can't be counted as entries.
- A `bash` result that only gained a tool hint (such as `find`'s hint to prefer the file-search tools) reports `details.rtkCompaction.applied: false, techniques: []`. Before, a 2-line `find src -name '*.ts'` reported `applied: true, techniques: ["file-listing"]`. A test command's ANSI-only result still reports `applied: true, techniques: ["test-output"]`.

## [0.19.1] - 2026-11-02

`bash` compression no longer drops or mislabels output from chained or piped commands, and every compressed result says how to see the full output.

### Fixed

- A chained or piped `bash` command line is compressed only when exactly one of its parts prints, and that part picks the compressor. Before, the first command decided for the whole output: `git log -3; gh pr view 259 --json body` ran through the `git log` compressor, which replaced the PR body with "… and N more commits". Parts known to print nothing (`cd`, `pushd`, `popd`, `export`, `unset`, `set`, `mkdir -p`, `true`, `:`, bare assignments) and parts that feed a pipe don't count, so `cd sub && git diff` still compresses as `git diff`, while `git diff | cat` and `git status && git diff` pass through. See `docs/bash-output.md`.
- Every `bash` result a compressor changed starts with the `[RTK: compressed …]` notice naming `PI_RTK_BYPASS=1 <command>`, whatever its size. Before, a result under 2000 B or one that saved less than half carried no notice, so a shortened `git log -3` gave no sign that lines were missing.

## [0.19.0] - 2026-11-02

Pi 1.5.0 is now the one tested host. No tool behaves differently.

### Changed

- The extension is developed and tested against exactly one Pi host, Pi 1.5.0, which `package-lock.json` locks; Pi 1.4.0 is no longer tested. Peer ranges stay `"*"`.
- On Pi 1.5 and newer, Pi's "Extension Updates" notice shows this changelog's new entries on the first fresh launch after you update the extension; Pi's `collapseChangelog` setting condenses it to one line. A test runs the tested Pi's own changelog parser on this file, so an entry Pi cannot read fails CI.

## [0.18.0] - 2026-11-01

Pi 1.4.0 is now the one tested host, and the tools this extension replaces regain what Pi's built-ins gained since 0.84.2.

### Added

- `read`, `edit`, `write` and `bash` request Pi's `strict: "prefer"` constrained sampling (`{ type: "json_schema", strict: "prefer" }`), as the built-ins they replace do. On a provider that supports it, `read`, `write` and `bash` arguments are sampled against their schemas, where every optional field becomes required and nullable; a `null` runs as if the field were omitted, as it already did. `edit`'s schema does not pass the host's strict conversion, so Pi sends it unconstrained.
- A finished `bash` row shows how long the command took (`↳ 1 line returned • Took 4.2s`), from the duration the host records and formatted as the built-in `bash` row formats it. A partial row, or a host that records no duration, shows none.

### Changed

- The extension is developed and tested against exactly one Pi host, Pi 1.4.0, which `package-lock.json` locks. Hosts older than the lock are no longer tested, and CI runs a single host lane instead of the locked Pi 0.84.2 lane plus a separately installed Pi 1.2.0 lane. Peer ranges stay `"*"`.
- `PI_COMPAT_HOST=<pi-coding-agent install>` runs the host tests and `npm run typecheck:pi-host` against another Pi before the lock moves, expecting that install's own version; unset, the locked host is selected. A missing install fails instead of falling back. See AGENTS.md's "Host compatibility".

### Fixed

- An expanded failed `bash` row whose output starts with a blank line heads with `command failed` instead of a bare `↳`.

## [0.17.0] - 2026-10-31

Anchor freshness now matches what the model sees: the extension's own edits keep a file's anchors usable, and any `bash` change to a file expires them. Thanks to @llehouerou, whose PRs #237–#240 found these four defects and proposed the fixes this release ships in reworked form.

### Fixed

- An anchored `edit` after the extension's own successful `edit` or `write` to the same file no longer demands a re-read on the next turn. The own mutation used to expire the file's freshness, so the shift remapping for own writes never ran across turns; a change made outside the extension (bash, another process) still requires fresh anchors. A cross-file `move_lines` no longer tells the model to re-read the source; it reports the source's line shift instead. Based on #237 by @llehouerou.
- `edit` and `write` declare Pi's sequential execution mode, so a turn that contains either runs its calls in call order. A `read` batched after an `edit` of the same file used to run concurrently with it and could show the pre-edit file, so the next anchored edit through it failed. Turns without an `edit` or `write` still run in parallel. Based on #238 by @llehouerou.
- `bash` commands are checked for file changes in every command of a chain (after `;`, `&&`, `||`, `|`, newlines, keywords such as `if`/`then`, `NAME=value` prefixes, subshells and `$(…)` substitutions), not only in the first word of the line. Heredoc bodies and a quoted `>` no longer count as writes, and `<<<` no longer opens a heredoc. Relative targets resolve against a literal `cd` earlier in the command; after a `cd` it cannot follow, only absolute targets count, and a subshell's `cd` ends at its `)`. A command behind `sudo`, `env`, `command`, `exec` or `xargs` is still not detected. Based on #240 by @llehouerou.
- A file that a `bash` command changes needs fresh anchors before the next anchored `edit`, even when the command failed or the file is known only from `write` or `edit`. Freshness used to expire only through a stale earlier read, and only after a successful command, so a file known only from `write` or `edit`, or one changed by a failed `cmd > file`, kept accepting its old anchors. Based on #239 by @llehouerou.

## [0.16.1] - 2026-10-14

### Fixed

- Restore all eight numeric parameter hints in codemode declarations for `read`, `grep`, and `ast_search` without changing number/string validation or coercion (#277).
- Clarify that `find` entries are relative to the resolved search root (`path`, default cwd), and that `ls` returns basenames to join with its resolved absolute directory; expose the joining guidance in registered metadata, output comments, and examples (#278).
- Return the existing coded `file-not-found` failure for delegated image ENOENT in value mode, while preserving default rejection, joined-image success, and non-ENOENT exceptions (#279).

### Changed

- Update the independently pinned runtime and declaration compatibility lane to Pi 1.2.0 while retaining the locked Pi 0.84.2 lane, mandatory Nu assertions, and historical benchmark measurements.
- Compact repetitive tool metadata to keep all nine tool sections and required safety hints within the unchanged default codemode inline budget.

## [0.16.0] - 2026-10-12

### Added

- `read` can recover any part of a long line: `charOffset` (with `offset`) and `charLimit` select a bounded window (default 500 characters, capped at 10,000) of one line. The `LINE:HASH` anchor is still computed from the full line, results report remaining characters and the next call, and `ptcValue.window` / rehydration descriptors carry the window. Thanks to CrazyCoder (#219), whose proposal motivated this. The unbounded `unclipped` flag and the settings-gated `read.allowUnclipped` schema variation from that PR were intentionally not adopted, to keep reads context-bounded and the tool schema static (#268).
- `edit` accepts optional `literal: true` on `set_line`, `replace_lines` and `insert_after` to write `new_text` exactly as given, skipping prefix cleanup and the `insert_after` anchor-echo drop (#270).
- Line-shifting edits report `Line numbers shifted by ±K from old line N; …` so callers know which earlier anchors are stale (#271).

### Changed

- Clipped long lines in `read` output now end with `... [truncated, N chars total; read({offset:L, charOffset:K})]`, telling the agent how to fetch the remainder. A cut that would split a surrogate pair now backs off by one character.
- Ship a bundled `dist/index.js` (esbuild, ESM syntax, npm packages external, `dist/package.json` typed `commonjs`) as the Pi entry, cutting extension startup versus loading ~107 TypeScript modules through jiti; an unbuilt checkout still loads `index.ts`. Prompts and outline scripts resolve from the package root in both layouts. Based on the measurements and proposal in PR #226 by valentinoPereira; see `docs/startup-performance.md` (#267).

### Deprecated

- Bundled `nu` is deprecated, not removed. Nu remains available for at least one published deprecation release; removal occurs only in a separately announced breaking release after migration-example verification and the removal checklist pass. Registration, binary provisioning, configuration, execution results, and compatibility assertions are unchanged. Prefer dedicated file tools plus codemode composition and Bash for external CLIs. See [Nu deprecation and migration](docs/nu-deprecation.md) for tested replacements, Nushell retention options, and the removal checklist (#266).

### Fixed

- `edit` no longer silently rewrites `new_text`: a `LINE:HASH|` prefix is removed only when it is a real anchor of the file's current lines, bare `HASH|` prefixes only when every line carries a hash of this file, and leading `+` is never removed. Look-alike content such as `12:30|meeting`, `abc|def`, `+ item` and `+1` is written verbatim, and any removal is reported as a warning (#270).
- An anchor from a view taken before the tool's own line-shifting edit can no longer land on a different line with the same hash. It is remapped to where its line moved when unambiguous (with a note), and otherwise refused with `hash-mismatch` and fresh rows. The pending-diff preview applies the same check (#271).
- `ast_search` patterns that start with `-` (`--$A`, `-$A`, `--help`) are now searched instead of failing as ast-grep CLI flags; the pattern is passed as a single `--pattern=<p>` argument (#272).
- `ast_search` reports a `pattern-parse-error` (`Pattern failed to parse: …`) when ast-grep warns that a pattern with no matches contains a syntax ERROR node, instead of "No matches found". A valid pattern that matches nothing still returns `No matches found for pattern: …` (#272).
- `ast_search` rejects empty or whitespace-only patterns with `invalid-pattern` before running ast-grep, and no longer prefixes errors with the `@ast-grep/cli` "postinstall script did not run" banner (#272).
- `write` of more than 2000 lines or 50 KB of anchor text returns a short summary (`Wrote <path> (<N> lines, <B> bytes). … use read with offset/limit to get anchors before editing.`) instead of up to 50 KB of anchors with a hint pointing at the invisible `ptcValue`. Its structured value is bounded (`lines: []`, `truncated: true`, `totalLines`, `bytes`, an `anchors-omitted` warning, no `diff`/`diffData`), which fixes the codemode `out of memory` error on very large writes. Smaller writes are unchanged (#273).
- `write` of binary-looking content now succeeds with a `binary-content` warning instead of being reported as an error after the file was written. Content with bare carriage returns is still refused (#273).
- `write` rejects non-string `path`/`content` with an `invalid-type` error instead of a raw `TypeError` or a misleading `fs-error`. Pi hosts convert numbers and booleans to strings before the tool runs; this is now documented (#273).

## [0.15.1]

### Fixed

- Keep symbol ranges, selected source lines, local support, and appended maps on the same captured snapshot during concurrent writes; isolate snapshot-map caches and return `read-snapshot-unavailable` without an edit baseline if snapshot acquisition fails (#228).

## [0.15.0] - 2026-10-02

### Added

- Pi codemode integration: `read`, `grep`, `ast_search`, `edit`, `write`, `ls`, and `find` declare compact `outputSchema`s and return `structuredContent` (`{ text, ...ptcValue }`) on success. Codemode scripts receive anchors and raw lines instead of rendered text, and `grep` script records include `raw`. Error results keep rejecting in scripts.
- MCP-style tool `annotations`: the read-only tools are marked `readOnlyHint`, while `edit` and `write` are marked `destructiveHint`. `bash` and `nu` keep Pi's conservative defaults.
- Real Pi codemode executor test (`tests/pi-host-codemode.test.ts`) chaining `grep` → `edit` → `read` in a script.
- `edit` refuses to overwrite lines that changed on disk since the model was shown them, including lines inside a `replace_lines` range and lines matched by text `replace` (previously only the named anchor lines were verified). The refusal returns the current rows with fresh anchors, which count as seen for the retry.
- Small-model input tolerance: anchors pasted without a line number (`HASH` or `HASH|content`) resolve when exactly one line matches; `replace.old_text` pasted with `LINE:HASH|` row prefixes matches those rows as whole lines; CRLF `old_text` matches LF-normalized files; `text-not-found` lists the closest current lines with anchors; `replace_symbol` aimed at a line explains how to use `set_line`.
- `tests/edit-scenarios.test.ts`: the 34 pi-edit-benchmark scenarios as deterministic tool-level tests.
- `copy_lines` and `move_lines` edit variants: copy or move an anchored line range to after an anchor, byte for byte, within the file or from another file via `from_path` (a cross-file `move_lines` also deletes the range from the source in the same call). Models no longer retype blocks, which dropped invisible characters and added stray blank lines. A source range that changed since it was read is refused with fresh anchors, and nothing is written.
- Corrupted-retype guard: an anchored edit whose new text retypes 3 or more lines the model was shown, but changes invisible or lookalike characters in them (zero-width characters, non-breaking spaces, lookalike hyphens), is refused with `corrupted-retype` and a ready-to-use `copy_lines` call. Byte-identical retypes and in-place rewrites of the replaced lines are allowed.
- `scripts/bench/explicit-edit.mjs`: local macOS runner for the Explicit Edit benchmark tasks through headless Pi, comparing arms (`pi-default`, `ref:<git>`, `working`). See `docs/benchmarking.md`.

### Changed

- The independent current-host compatibility lane now pins Pi 1.0.0 (was 0.99.1) and also runs the codemode test.
- Anchor hashes include whitespace (only a trailing CR is ignored). A reindent or trailing-space change makes an anchor stale instead of letting a stale view be written back.
- `read` and `write` no longer show a phantom empty last row for files ending in a newline. Anchors on that row from older reads still work, and `insert_after` on the last line keeps the final newline.
- Replacements are applied literally: wrapped lines are no longer collapsed back, and boundary lines repeated in `new_text` are kept (with a duplicate-line warning) rather than silently dropped.
- An edit that produces identical content is a successful no-op (`ptcValue.ok: true, noop: true`) instead of a `no-op` error, so models stop retrying it.
- A text `replace` with an exact, unique `old_text` no longer requires a prior `read`. A non-unique `old_text` without `all: true` is refused with `ambiguous-match` and the matching lines' anchors, instead of silently editing the first occurrence. Rows shown in edit refusals count as read, so their anchors can be used directly.

### Removed (breaking)

- PTC integration surfaces, which Pi codemode replaced: the `HASHLINE_TOOL_PTC_POLICY` / `getHashlineToolPtcPolicy` exports and their types, per-tool `ptc` metadata (including `LS_PTC`, `FIND_PTC`, and `NU_PTC`), and the executor map published on the `hashline:tool-executors` EventBus channel and `globalThis.__hashlineToolExecutors`. Use `ctx.executeTool()` and tool `annotations` instead. `details.ptcValue` keeps its historical name because sessions persist it and renderers read it.
- Content-similarity relocation of stale anchors (`Fuzzy-relocated anchor ...`). A changed line is now always refused with fresh anchors rather than matched to a similar line.

### Fixed

- Tool calls issued by codemode scripts (`parentToolCallId`) no longer count toward repeated-call warnings. Doom-loop and context-hygiene notices are no longer prefixed onto (and consumed by) nested results that only scripts see; they go to the next model-visible result. Context-hygiene effects of nested calls are still recorded.

## [0.14.1]

### Fixed

- Reject required JSON `null` arguments before Pi's schema conversion can turn them into valid-looking scalars and cause unintended reads or writes; preserve optional-null omission, numeric-string acceptance, and literal `"null"` values (#258).
- Accept both npm 11 array and npm 12 keyed-object `npm pack --json` results in package-content and mapper-tarball regression tests (#258).

### Added

- Real-host pipeline regression coverage across registered tools and an independent, pinned Pi 0.99.1 CI lane with an npm 11/12 matrix; document the host's preparation-error metadata limitation (#258).

## [0.14.0] - 2026-08-18

### Changed

- Raised the supported Node.js baseline to 22.19 or newer to match the locked Pi 0.84.2 host, aligned package and lockfile metadata plus user and contributor guidance, and added regression coverage that keeps the package engine synchronized with the exact locked host (#255).

## [0.13.0] - 2026-08-12

### Fixed

- Encoded current static input constraints for `read`, `edit`, `grep`, `ast_search`, `write`, `ls`, `find`, and `nu` in compact provider-visible descriptions. This is metadata-only: JSON Schema structure, runtime validation, errors, and structured results are unchanged. Post-#248 symbol reads remain composable with limits, maps, and local bundles, while `symbol+offset` and bundle-without-symbol remain invalid.

### Documentation

- Added an evidence-based metadata diagnosis and reproducible session scanner. Before/after rates are explicitly correlational because model mix changed; they are not causal proof or a release gate.
- Clarified that registered descriptions, snippets, and guidelines are provider-visible while full `prompts/*.md` bodies are detailed references whose edits do not automatically reach providers.
- Rebuilt the README around installation and the first anchored read/edit, moving current Bash, configuration, context-hygiene, integration, structured-output, and metadata detail into linked package-shipped documents.

## [0.12.0] - 2026-08-10

### Changed
- The C and Swift structural mappers now use tree-sitter AST parsing via the packaged `web-tree-sitter` WASM runtime instead of regex/brace-depth scanning, joining Rust, C++, and Java on the same parsing, memory-hygiene, and error-reporting contracts. C gains correct handling of multiline function-pointer typedefs, K&R definitions, `__attribute__` declarations, unions (marked with a `union` modifier), and anonymous aggregates; Swift gains correct `class`/`struct`/`actor`/`enum`/`extension` disambiguation, operator-overload names, and nested `deinit`/method symbols. Both mapper cache versions are bumped so stale structural maps regenerate (#194).

## [0.11.3] - 2026-08-07

### Fixed

- JSON structural maps now derive exact source ranges from the original JSON text, preserve nested object and array paths, count trailing/no-trailing-newline files consistently, and return the requested property from `read({ symbol })` instead of unrelated ordinal lines. JSON mapper cache identity is bumped so stale range maps are not reused (#237).
- Anchored `edit` batches now reject intersecting replacement/deletion targets and unstable consumed insertion boundaries before mutation, return the structured `overlapping-edit` error, preserve safe duplicate and same-anchor insertion semantics, and leave rejected files unchanged (#238).

## [0.11.2] - 2026-08-03

### Changed
- Runtime Rust, C++, and Java WASM grammars now come from the packaged `@repomix/tree-sitter-wasms` dependency while retaining `web-tree-sitter` 0.26 compatibility (#224).

### Fixed
- `edit` and `write` no longer build changing diff previews from incomplete streamed arguments; pending previews wait for complete arguments before performing file I/O or diff work (#221).
- Bash filtering no longer fabricates successful build summaries for failed commands or trigger words that merely occur as data; failed output is preserved (#222).
- Unsupported long-form `git status` output is preserved instead of being compacted into a misleading clean-status result (#223).
- `grep` keeps the real source line and hash anchor when matched content itself contains colon-delimited numbers such as diagnostic locations (#226).
- `edit` rejects NUL-containing or malformed UTF-8 input before mutation and preserves every original byte (#227).
- Structural-map caches now fingerprint complete files, so same-size changes beyond the first 64 KiB invalidate both in-memory and persistent entries even when mtime is restored (#186).
- Published packages now include the Python and Go mapper source helpers required by installed-layout dedicated mappers (#180).

## [0.11.1] - 2026-06-19

### Fixed
- `find` no longer fails silently for slash-containing globs. `find` matches basenames, not paths, so a pattern like `src/*.ts` or `src/**/*.ts` never matched and returned a bare "No files found" with no explanation. When the pattern contains a `/` and produces no results, the output now appends a hint: `find matches basenames, not paths — drop the directory segment or pass it via path: (e.g. find("*.ts", path: "src/readmap")).` The hint covers both the `fd` and node-fallback backends; matching behavior is unchanged (#220).
## [0.11.0] - 2026-06-18

### Changed
- `write` and `edit` now write files atomically via a shared `src/fs-write.ts` helper (`resolveMutationTargetPath` + `writeFileAtomically`): content is written to a same-directory temp file (`open` with `wx`/`0o600`) and `rename`d over the target, so a target is never left partially written. Symlinked targets are written through to their real target and the symlink is preserved; hard-linked targets (`nlink > 1`) are updated in place so the inode and all links are kept. Existing files preserve their prior permission mode; newly created files keep the OS/umask default. The file-mutation queue is now keyed on the resolved target path so symlink/target aliases serialize. Atomic-write/rename failures (including `EXDEV`) surface through the existing `fs-error` envelope with `fsCode`/`fsMessage` — no new error codes (#215).
- Behavior change: because edits/writes now land via a directory-level `rename`, editing or overwriting a read-only file (`0o444`) that lives in a writable directory now succeeds (previously this failed with `permission-denied`). A write is only refused when the **containing directory** is not writable (#215).

## [0.10.0] - 2026-06-18

### Added
- Collapsed `bash`, `read`, and `grep` TUI results now show a tail preview instead of being content-free: the existing summary line is followed by the last N visual lines of output (default 5), with a muted `… (K earlier line(s) • Ctrl+O to expand)` hint when earlier lines are hidden. Controlled by the new `display.previewLines` setting (env `PI_HASHLINE_PREVIEW_LINES`; precedence env → JSON → default 5); set to `0` to restore the previous content-free collapsed summaries. The change is display-only — model-facing tool text, `details.ptcValue`, RTK bash compression, and the Bash context guard are unchanged. `grep` keeps its expand affordance when the expanded per-file count list adds detail beyond the preview (#214, PR #152).

## [0.8.16] - 2026-05-28

### Changed
- Tree-sitter mappers (`rust`, `cpp`, `java`) now share their low-level helpers (`normalizeWhitespace`, `getNodeText`, `getLineRange`, `findFirstDescendant`, `finalizeSignature`) via `src/readmap/mappers/tree-sitter-helpers.ts`. Behavior-preserving refactor; structural-map output shape is unchanged. `MAPPER_VERSION` bumped (rust 2→3, cpp 2→3, java 3→4), which invalidates persistent-map cache entries for the affected languages on first read (#202, PR #135).
- `write` tool now carries an explicit inline `ptc` policy (mutating, not safe by default) and is registered in `HashlineToolName` and `HASHLINE_TOOL_PTC_POLICY`. The PTC drift guard test was replaced with a mechanical check that cross-references each live tool's inline `ptc` against the exported policy and emitted executor map, so a tool added without a policy entry now fails CI (#201, PR #134).

### Removed
- Dead `BASH_FILTER_ENABLED = true` constant and its unreachable branch in `index.ts`; the live `filterBashOutput` path is unchanged (#200, PR #133).

### Fixed
- TUI renderer tests for the collapsed-diff default (`edit-render-tui.test.ts`, `edit-pending-diff-render-success.test.ts`) are now isolated from the user's real `~/.pi/agent/hashline-readmap/settings.json`, so a machine configured with `edit.diffDisplay: "expanded"` no longer produces false test failures (#200, PR #133).

## [0.8.15] - 2026-05-25

### Changed
- Release 0.8.13: Rust, C++, Java, and edit syntax validation now use `web-tree-sitter` with packaged `tree-sitter-wasms` grammars instead of native `tree-sitter*` packages. Native grammar dependencies were removed and unsupported Clojure mapper support was dropped (#192).
### Fixed
- `ast_search`: when the bundled `@ast-grep/cli` binary cannot be resolved, the PATH fallback now prefers `ast-grep` over `sg`, avoiding the `sg: group 'run' does not exist` error caused by util-linux's setgid `sg` on Linux. Thanks to @Ramblurr for the original investigation in [GH #112](https://github.com/coctostan/pi-hashline-readmap/issues/112) and PR #113.
- `readmap` mappers (`python`, `go`, `fallback`, `json`, `ctags`) now invoke subprocesses via `execFile` or in-process scanning instead of shell `exec`, so paths containing shell metacharacters (`"`, `` ` ``, `$`, `;`, `|`, `&`, newline) no longer break quoting or produce null maps ([GH #116](https://github.com/coctostan/pi-hashline-readmap/issues/116)). Each migrated mapper now carries a comment forbidding `exec`-with-template to prevent regressions.
- TUI diff renderer: pending `write`/`edit` previews now include `+`/`-`/space textual markers in the gutter (`▌+ `, `▌- `, `▌  `) in addition to color, so add/remove rows are distinguishable in plain-text transcripts, screenshots, and screen readers ([GH #190](https://github.com/coctostan/pi-hashline-readmap/issues/190)).

## [0.8.2] - 2026-04-30

### Fixed
- Harden Bash recoverability by validating Pi full-output paths before reading them and by preserving original/pre-RTK snapshots when the Bash context guard trims without a valid Pi original path.
- Preserve recoverability metadata when trim-time original snapshot writing fails.

### Docs
- Document the Bash context guard variables, default-on policy, `PI_HASHLINE_BASH_CONTEXT_GUARD=0`, raw-byte/positive-integer parsing, clamp/fallback semantics, and `PI_RTK_BYPASS=1` interaction.
- Record the release instruction to bump the package number whenever the Bash guard contract docs/release notes are updated.

## [0.8.0] - 2026-04-28

### Added
- Opt-in `grep` final output budget controls via `PI_HASHLINE_GREP_MAX_LINES` and `PI_HASHLINE_GREP_MAX_BYTES`; values can only tighten existing defaults and invalid values fall back safely.
- Phase 0 context-hygiene metadata for read, search, command-output, and mutation tool results, including an opt-in `context_hygiene_report` debug tool behind `PI_CONTEXT_HYGIENE_DEBUG=1`.
- Stale-context contract foundations for mutated-file context tracking and downstream context replacement work.

### Fixed
- `edit`: restore the default shell rendering path.
- `edit`: preserve blank lines in `replace_lines` wrapped-line restoration.
- Structural map cache: validate content hashes on in-memory cache hits to avoid stale maps.

### Docs
- Refresh README configuration, context-hygiene, release, and documentation links for the current codebase.
- Update exploratory functional testing notes for the current suite size and coverage areas.

## [0.7.0] - 2026-04-20

### Added
- Anchor-contract prompt/docs alignment (#42).
- Surface edit semantic annotations + replace-only guidance (#43).
- Require confirmation for fuzzy symbol matches (#44).
- `grep` `scopeContext` windowing (#45).
- `find` regex pattern, `modifiedSince`, `minSize`/`maxSize`, `sortBy`/`reverse` options (#46).
- Expose `ls` / `find` / `nu` hashline executor surface (#47).
- `nu` lazy-load advanced guidelines (#48).
- Structured `ptcValue` error envelopes (#49).
- Doom-loop escalate from warning → append-then-review in `edit` (#50).
- Bash compression raw-bypass via `PI_RTK_BYPASS=1` (#51).
- Persistent structural-map cache across sessions (#52).

### Fixed
- `find`: validate `maxDepth` ≥ 0 before spawning `fd` (#112).
- `read`: reject empty / whitespace-only `symbol` instead of silently returning full file (#113).
- `ls`: validate `limit > 0` and surface invalid-glob errors (#114).
- `ast_search`: report `path '<x>' does not exist` instead of silent "No matches" (#115).
- `write`: map `EACCES`/`EPERM`/`EISDIR`/`ENOENT`/`ENOSPC`/`EROFS` to friendly messages (#116).

### Docs
- `AGENTS.md`: correct extension-loading description (absolute-path entry in `~/.pi/agent/settings.json`, not a symlink) and note the restart requirement for running sessions (#117).
- `README.md`: document persistent map cache, `scopeContext`, new `find` filters, `PI_RTK_BYPASS`, edit semantic summaries, and fuzzy-symbol confirmation banners (#118).

## [0.4.0] - 2026-03-24

### Added
- Semantic edit summaries for `edit`, including additive structured metadata and optional difftastic-backed classification.
- Additive output-contract metadata for `read` local bundles and `grep` symbol-scoped results.
- Render helpers / richer TUI rendering for `read`, `grep`, `edit`, and `sg` tool output.
- Additional RTK compressors and routing improvements for Docker, package managers, HTTP clients, transfer tools, and file-listing commands.
- EventBus / global executor exposure for downstream consumers.
- Public PTC policy / structured output integration for hashline tools.

### Changed
- Repo metadata and docs were cleaned up for the `0.4.0` release.
- README and local agent guidance were refreshed.

## [0.3.0] - 2026-03-16

### Added
- Symbol-addressable reads via `read(path, { symbol })`, including ambiguity handling and graceful fallback warnings.
- Bash output compression filter wired into the extension tool-result flow.
- Faster hash generation via `xxhash-wasm`.
- Lower-syscall `read` / `edit` file access paths.
- Grep output summary headers, smarter truncation, and context-window deduplication.
- AST-grep range merging to reduce duplicate output blocks.
- Compact single-line edit diffs.

### Changed
- README and release metadata were updated for the `0.3.0` release.

## [0.2.0] - 2026-03-03

### Added
- Unified project scaffold combining hashline read/edit/grep behavior, structural read maps, and RTK bash-output compression foundations.
- Core source layout under `src/`, `src/readmap/`, `src/rtk/`, `scripts/`, `prompts/`, and `tests/`.
- Initial Vitest suite and TypeScript project configuration.

## [0.1.0] - 2026-03-02

### Added
- Initial local development baseline for the combined extension workspace.
