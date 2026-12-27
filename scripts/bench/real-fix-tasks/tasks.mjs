/**
 * Past fixes of this repo as tasks for the four-setup A/B (hashline-worth (Hashline is tested against
 * bash and plain Pi)). Each is data: the fix's commit, whose parent is the starting tree; the test files
 * that judge an answer, as that commit left them; and a prompt that states each name and text those tests
 * expect. realFixTask in tool-ab.mjs builds the workspace and runs the tests.
 *
 * Tests are chosen to accept any correct fix, so a task leaves out a test file its commit changed when
 * that file pins an internal the prompt has no reason to name.
 */

const EVERY_PROMPT = "Make this change in this repository. Tests you can't see will check it, so keep the names and parameters of what the code already exports. Every dependency needed is installed: `npm test -- tests/<file>.test.ts` runs one test file. Many tests outside your change already fail here, so leave those. A test that expects the old behaviour may need updating.";

/** The newest fix first. */
const tasks = [
	{
		id: "find-odd-names",
		commit: "0c28f039c2759a60b098fe5a0291c293fefd4650",
		tests: ["tests/find-regex.test.ts"],
		prompt: "The find tool with `regex: true` lists files with `fd` and gets some names wrong. A name that holds a carriage return, U+2028 or U+2029 is reported as two files, and one that ends in such a character loses it, so a pattern can match a file that doesn't exist. Report each name whole, with every character it holds. fd ends each name with `\\n` and nothing else separates them, but its output can arrive in chunks cut anywhere, even inside a character, and the last name can lack its `\\n`. All else stays as it is:\n- The arguments fd is called with. The regex isn't among them: it is matched here, against each name without its folders.\n- `\\` in a name is read as `/`. The `./` before a name and the `/` after a folder's are left off. An older fd prints a folder without that `/`, and with `type: \"dir\"` it is still reported as a folder.\n- A name outside the folder, `../` or `..\\` first, is left out, but not one that only begins with two dots, such as `..cache/in.ts`.\n- A listing is read to its end, however long.\n- An fd that fails before listing anything, or is killed, even after listing some names, is an error that holds what fd wrote to stderr, or else the signal's name. An invalid regex gets the error it gets now.",
	},
	{
		id: "outside-paths-absolute",
		commit: "14312340492e0a9b20d287ad0269376015cc4f23",
		tests: ["tests/context-hygiene-write.test.ts", "tests/sg-output.test.ts", "tests/write-truncation.test.ts"],
		prompt: "The grep tool names a file outside the working directory by its absolute path, but ast_search and write name one by a `../` path. Make those two do as grep does: ast_search in its `--- <path> ---` header, and write both in its `Wrote <path> (…)` text and in the `path` of its structured value. A file inside the working directory keeps its relative path.",
	},
	{
		id: "markdown-sections",
		commit: "e764dd10123381c803e1b7dbf742c06fd4564859",
		tests: ["tests/readmap-mappers-files.test.ts"],
		prompt: "In the structural map of a Markdown file, a heading's section ends at the very next heading, so reading the section `## Usage` stops before its own `### Basic` subsection. End a section on the line before the next heading of the same or a higher level, or on the file's last line when there is none. Maps are cached on disk with the old ranges, so also raise the Markdown mapper's `MAPPER_VERSION` from 1 to 2.",
	},
	{
		id: "digit-only-anchor",
		commit: "44eeb100d308d0520c2590d6584019d3e9a48cbb",
		tests: ["tests/edit-digit-anchor.test.ts"],
		prompt: "The edit tool's anchors are `LINE:HASH`. Models sometimes send digits alone, `\"49\"` or `\"49:\"`, leaving the hash out. That fails with `Invalid line reference`, or, when the digits happen to be some line's hash, edits that other line. Read digits alone as a line number without its hash, never as a hash, in every anchor field of every edit kind, `copy_lines` and `move_lines` included. Refuse the edit, write nothing, and:\n- say `\"49\" is a line number without a hash` (the number without a colon) and show that line's current `LINE:HASH|text` row, taken from the source file when the anchor is in a `from_path` file. The row can be used in a retry with no new read, even if the line changed on disk since the last one.\n- if the file has no such line, say `line 49 does not exist` instead. That covers line 0, and the empty line after a final newline.\n- don't count such an anchor among the lines reported as `changed since last read`. A stale anchor in the same call is still reported so, `1 line has changed since last read`, and both rows are shown.",
	},
	{
		id: "hint-pipeline-heads",
		commit: "53a31edb2e915317f091a674fef46ca23a4f9305",
		tests: ["tests/bash-anti-pattern-hints.test.ts"],
		prompt: "The bash tool appends a hint toward a dedicated tool when a command uses `cat`, `grep` and the like. It looks at the whole command, so `npm test | grep x`, which only filters output, is told to use the grep tool. Judge only the first command of each pipeline: `echo hi | grep hi` and `git log | cat` get no hint, while `grep -rn x src | head`, `cd src && rg x` and `npm test; cat log.txt | tail` still get theirs. Keep the hints' texts and their order of priority.",
	},
	{
		id: "empty-insert-blank-line",
		commit: "36411f7fd4912ac92d4dff34b432dd035cc2e41f",
		tests: ["tests/edit-insert-blank-line.test.ts"],
		prompt: "An `insert_after` edit with an empty `new_text` changes nothing and reports `No changes made`. Make it insert one blank line after its anchor, with `literal: true` too, and after the file's last line. In an empty file it leaves exactly one newline. When `new_text` is empty and the `text` alias is not, `text` is still what gets inserted. `set_line` and `replace_lines` keep their behaviour.",
	},
	{
		id: "edit-missing-file",
		commit: "d7085fda1e4e00aafeacc9b3078bdc6d51d98fe3",
		tests: ["tests/edit-missing-file.test.ts"],
		prompt: "An anchored edit, or a `replace_symbol`, on a file that doesn't exist fails with code `file-not-read` and tells the model to get fresh anchors for a file nobody can read. Fail with the code `file-not-found` instead, in a message that gives both the path as it was passed and the absolute path it resolved to, and doesn't mention fresh anchors. A missing `from_path` of a `move_lines` edit fails with the same code and both paths, leaving the target file as it was. An existing file that hasn't been read still fails with `file-not-read`.",
	},
	{
		id: "grep-paths-from-cwd",
		commit: "91a9760d4dc2e0066d584ab9300d0afa11ce5949",
		tests: [
			"tests/grep-builtin-line-truncation.test.ts", "tests/grep-cwd-paths.test.ts", "tests/grep-output.test.ts",
			"tests/grep-ptc-value.test.ts", "tests/grep-scope-context.test.ts", "tests/grep-summary.test.ts",
			"tests/grep-symbol-scope-schema.test.ts", "tests/grep-symbol-scope.test.ts", "tests/java-readmap-registration.test.ts",
		],
		prompt: "The grep tool prints each file relative to its `path` argument, and in summary mode by its absolute path, so a printed name often can't be passed to read or edit as it is. Name each file relative to the working directory, whatever `path` was given, a single file included. With `path: \"pkg\"` that is `--- pkg/sub/view.ts (1 matches) ---` and `pkg/sub/view.ts:>>1:<hash>|<text>`, and in summary mode `pkg/sub/view.ts: 1 matches`. A file outside the working directory is named by its absolute path in all of these. Output grouped by symbol names files the same way, in its text and in the `displayPath` of its structured scope groups. The structured records keep their absolute `path`, and warnings keep naming files as they do now.",
	},
	{
		id: "word-diff-untouched",
		commit: "76732942c50bce389b98decf81d076ed03922a50",
		tests: ["tests/rtk-git.test.ts"],
		prompt: "The output of `git diff` is compacted before the model sees it. A word diff marks its changes inside the line, so the compactor takes changed lines for context and drops them. Pass a word diff through with nothing removed but ANSI codes, reported as not `compacted` and with an empty `dropped` list. A word diff is a `git diff` with `--word-diff`, `--word-diff-regex` or `--color-words`, each bare or followed by `=<value>`, quoted or not, anywhere among its arguments, also when the command starts with `cd sub &&`. Ordinary diffs are compacted as before.",
	},
	{
		id: "full-output-from-metadata",
		commit: "1fec209236c45c02e00e200ee550c3032ca47e14",
		tests: ["tests/bash-original-output.test.ts", "tests/bash-original-output-integration.test.ts"],
		prompt: "When Pi cuts a long bash output it saves the whole to a temporary file, and this extension reads that file before compacting. It takes the file's path from the result's metadata (`details.fullOutputPath`), but also from any `Full output: <path>` line in the visible text. A command can print such a line itself, for instance a commit message in `git log --oneline`. Its output is then replaced by the content of whatever file the line names, or that file is given as its original. Take the path from the metadata only. A `Full output:` line in the text is ordinary output: it is kept, the file it names is never read, and the output is handled as any other without metadata, with the context guard on or off.",
	},
	{
		id: "drop-markers-count",
		commit: "ec867a7fbe15b2b51e2497d3a036d950f3e8da83",
		tests: [
			"tests/compact-diff.test.ts", "tests/repro-030c-compact-diff-changes.test.ts", "tests/rtk-compaction-builder.test.ts", "tests/rtk-drop-markers.test.ts",
			"tests/rtk-file-listing-lossless-integration.test.ts", "tests/rtk-file-listing.test.ts", "tests/rtk-git.test.ts",
		],
		prompt: "Compacted bash output ends each cut in a marker, but some markers give a wrong count or no unit, some cuts have none, and some don't set `truncated` in the compaction details. Give each cut below a marker with the true count, and make each of these markers set `truncated`. A trailing newline is never a line of its own.\n- `git diff` past its line cap: `... and N more lines`, not indented, in place of `... +N more changes`. The cap and N count lines of the compacted output, where a file's header is a blank line and a name line. A diff of 40 files with one changed line each compacts to 240 lines: 98 are kept and the marker says 142.\n- `git diff` context beyond 3 lines a side: the marker stays `  ... (N context lines)` and now sets `truncated`. A diff with exactly 3 has no marker.\n- `git status`: `  ... and N more files` for the staged, modified and untracked lists.\n- builds: an error longer than 10 lines ends in `  ... and N more lines` in place of a bare `  ...`. `... and N more errors` stays.\n- linters: `  ... and N more rules` after the top 10 rules and `  ... and N more files` after the top 10 files, when there are more.\n- `find` with more than 100 entries: `src/ (74 entries)` for a directory and `Total: 150 entries in 3 directories`, since entries can be directories. With 100 entries or fewer the output is unchanged, however many error lines it has.\n- `curl` bodies: `[... N more lines]` stays, its N now right. A body that isn't cut is unchanged, its trailing newline included.\n`ls` and `tree` output can't be counted this way, so no `ls` or `tree` command, `ls -R` and `ls -la` among them, is treated as a file listing any more: it passes through unchanged. Dropping mere noise, such as progress lines or Docker's intermediate containers, still doesn't set `truncated`.",
	},
	{
		id: "notice-every-compaction",
		commit: "856364a1ff38896ee8998177db2677916e326985",
		tests: [
			"tests/bash-build-failure-integration.test.ts", "tests/bash-context-guard-integration.test.ts", "tests/bash-filter.test.ts",
			"tests/bash-original-output-integration.test.ts", "tests/rtk-metadata.test.ts",
		],
		prompt: "A compacted bash result starts with a `[RTK: compressed …]` notice that says how to see the full output, but only when the original is over 2000 bytes and shrank to less than half. Smaller compactions cut output without a word. Show the notice, in its present format, whenever a compactor changed the output, whatever the sizes. Don't show it when none did: on empty output, under `PI_RTK_BYPASS=1`, on a test command's output that only lost its ANSI codes, when a compactor returned its input as it was, or when only a hint was appended. `filterBashOutput` says which it was in one new field of its result, the boolean `compacted`, present on every result.",
	},
	{
		id: "compound-command-routing",
		commit: "295851c00d3622fa47313e25aa946bd9402820ba",
		tests: ["tests/rtk-compound-routing.test.ts"],
		prompt: "Bash output is compacted by a compactor picked from the whole command line, so the output of `git log -3; echo done` goes to the git compactor, which cuts what `echo` printed. Compact only when exactly one part of the command line prints to the result, and choose the compactor by that printing part. The compactor, and the check for test commands, get its text in place of the line: for `cd sub && git diff 2>&1` that is `git diff 2>&1`.\n- A part doesn't print if it is inside a substitution, if it feeds a pipe, if it is only variable assignments, or if it is one of `cd`, `pushd`, `popd`, `export`, `unset`, `set`, `true`, `:` and `mkdir -p`. Any of those commands does print when given `-` (`cd -`) or a verbose flag (`-v`, `--verbose`, or `v` among grouped flags as in `set -ev`).\n- So `echo msg | git commit -F -` is a git command, `npm test 2>&1 | tail -5` is a `tail`, and `echo $(git log)` is an `echo`.\n- When no part prints, or several do, no compactor runs: the output passes through and the technique is `none`. The same goes for a command inside a loop, as in `for f in a b; do git diff $f; done`.\nStripping ANSI codes, `PI_RTK_BYPASS=1` and the appended hint still go by the whole line.",
	},
	{
		id: "bash-change-expires-anchors",
		commit: "2ea74f43e6b2d05ae983e8f149507fea19787fbb",
		tests: ["tests/context-hygiene-edit-guard-bash-stale.test.ts"],
		prompt: "After a bash command changes a file, an anchored edit that uses anchors from before must fail with `file-not-read` until the file is read again. That works only for a file that was shown by read and a command that succeeded. A file known only from the extension's own write or edit still takes its old anchors, and so does one changed by a command that failed, though `printf x > file; false` has already overwritten it. Make every file that the bash command classifier finds changed need a fresh read, however it became known and however the command ended, as soon as the bash result arrives.",
	},
	{
		id: "classifier-follows-cd",
		commit: "628f657cab1adb1499f6825fa1a55bed1e326e8c",
		tests: ["tests/bash-command-state.test.ts"],
		prompt: "The bash classifier's `extractShellFileMutationTargets(command, cwd)` lists the files a command changes, but resolves each one against `cwd`, so `cd sub && rm f` gives `f` rather than `sub/f`. Make it follow `cd`:\n- A `cd` with one literal operand moves the commands after it, relative to the directory it runs in. It may have options and `--` (`cd -P sub`, `cd -- sub`), follow a keyword (`if cd sub; then rm f; fi`), or be quoted, which keeps all its spaces (`cd ' my dir '`). Its own redirection resolves before it moves.\n- A `cd` inside `( )`, `$( )`, backticks or `<( )` counts only in there. Each of these starts in the directory of the command it belongs to, and they nest.\n- After a `cd` that can't be followed (no operand, `-`, two operands, a variable, `~`), the directory is unknown: list only targets with an absolute path. A relative `cd` keeps it unknown, an absolute one makes it known again, and so does leaving the subshell it happened in.\nKeep the order in which targets are listed now.",
	},
	{
		id: "own-edits-keep-anchors",
		commit: "ddc3ff171ad91421ba1eef292ddec7ab9ef19473",
		tests: ["tests/edit-scenarios.test.ts", "tests/repro-144-stale-read-edit-guard.test.ts"],
		prompt: "After the extension's own edit or write changes a file, an anchored edit on the next turn is refused with `file-not-read`, though the anchors the model has are still good: the extension already maps them to the lines' new places. A file that could be edited before our own successful edit or write should stay so after it, with anchors from the earlier read, or from write's own result. After `move_lines` takes lines out of a `from_path` file, that file's earlier anchors still edit it, so the result's note stays `Moved lines <start_anchor>..<end_anchor> out of <from_path>` and loses only what follows, the advice to `read it again`. All else stays as it is:\n- A text `replace` that succeeds in a file that was never read doesn't make its anchors usable, and a `move_lines` out of a file that was never read is refused.\n- A file that a bash command changed needs a fresh read.\n- In a file that another program changed unseen, an edit of a changed line is refused, while the other lines' anchors work with no new read.\n- The rows a refused edit shows can be used in the next edit with no read, even in a file that was never read.",
	},
];

/** Each task with the lines every prompt ends in. */
export const REAL_FIX_TASKS = tasks.map((task) => ({ ...task, prompt: `${task.prompt}\n\n${EVERY_PROMPT}` }));

const oldestFirst = REAL_FIX_TASKS.toReversed();

/** The same fixes as sessions of eight, in the order they were made; longSessionTask in tool-ab.mjs runs them. */
export const LONG_SESSIONS = [
	{ id: "older-fixes", fixes: oldestFirst.slice(0, 8) },
	{ id: "newer-fixes", fixes: oldestFirst.slice(8) },
];
