---
status: active
---
# Hashline is tested against bash and plain Pi

This extension gives AI models special tools for reading and editing files. Some research says strong models do as well, for less money, with nothing but a command line. This arc finds out for the Claude models the owner runs: the same coding tasks, done with four different sets of tools. It reports what happened; the owner then decides whether the extension is still needed.

## Destination
A recorded run of `scripts/bench/tool-ab.mjs` over four setups (bash alone, bash with `codemode`, Pi's own tools, Hashline) on Claude Opus 5.6, Sonnet 5.6 and Haiku 5.5 at `low` thinking through `pi-claude-header`, on 16 real fixes and 4 tasks where a file changes midway, its numbers in `docs/tool-cost.md`, with no ruling.

## Done when
- [ ] Four new arms declare exactly these tools: `bash-only` `bash`; `scripting` `bash`, `codemode`; `pi-codemode` `read`, `bash`, `edit`, `write`, `codemode`; `hashline-codemode` those five names, `read`, `edit` and `write` Hashline's, with `grep`, `ast_search` and `nu` — verified by `npm test -- tests/bench-tool-ab.test.ts` and the tool set in each pilot trace (ran at shape: `tool-ab.mjs --arms bash-only,…` gave `Unknown arm: bash-only`; the four sets seen on Pi 1.11.0 with a local stand-in model)
- [ ] `--tasks real-fix` selects 16 past fixes of this repo. Each one's hidden tests fail on its starting tree and pass with the fix; its prompt states every name and text those tests expect; its workspace holds neither those tests nor `space/`, where the fix's plan sits — verified by `npm test -- tests/bench-real-fix-tasks.test.ts` (ran at shape: `--list --tasks real-fix` gave `Unknown task id`; 27 of 31 fixes since September go red to green)
- [ ] `--tasks changing-file` selects 4 tasks in which a command the prompt asks for rewrites a file between two edits. The reference solution passes, and a solution that undoes the command's changes fails — verified by `npm test -- tests/bench-changing-file-tasks.test.ts` (ran at shape: `Unknown task id`)
- [ ] A run whose tool calls name this checkout or its GitHub repository, where the fixes can be read, is recorded failed as `answer-reached`, and `run.json` names the commit of each provider extension — verified by `npm test -- tests/bench-tool-ab.test.ts` (ran at shape: neither is in `tool-ab.mjs`; `providerExtensions` reads `[]` in November's `run.json`)
- [ ] The pilot is recorded: 2 tasks of each kind × 4 arms × 3 models, once, at most $20 by its `run.json`, and the owner has answered its costs with a go, a change or a stop — verified by that `run.json` and the answer, dated
- [ ] The full run is recorded: 20 tasks × 4 arms × 3 models × 3 repeats, at most $150 by its `run.json`. A section of `docs/tool-cost.md` gives, per model and arm, the mean and spread of pass rate, cost, tokens, wall time and refused edits, the passes per task, and how large a gap the run can show; it recommends nothing — verified by that `run.json` in `docs/tool-ab-hashline-worth/` and a read of the section, dated (ran at shape: no such directory)
- [ ] The extension itself is unchanged: `git diff --stat 895a3c2e -- src index.ts prompts` prints nothing, and `npm test && npm run typecheck` pass — verified by those commands (ran at shape: nothing; 649 files, 2833 passed, 147 skipped, `typecheck` clean)

## Now
Slice 3 (Files change midway in tasks) is active on `hashline-worth/03-files-change-midway`. Next: build it, then slice 4 (Pilot shows the real cost).

## Design
- **Chosen:** extend `tool-ab.mjs`. `ARMS` gains four rows and a `builtins` field, passed as `-e builtin:codemode`. Two task sets sit beside `locate-tasks/`: `real-fix-tasks/`, each task a commit, a prompt and its hidden test files, and `changing-file-tasks/`, each a small tree, its command and a checker. Both give the `prepare` and `verify` a `locate` task gives. The workspace is the commit's parent less `space/`, with `node_modules` cloned in, so a model can run tests; the hidden tests are copied in only after the model stops.
- **Other:** a public benchmark (SWE-bench) in containers, its own agent loop calling Pi.
- **Simpler by reader load:** the chosen. The cap, resume, traces and scoring exist and are tested; the other adds a second harness, containers and a task format, though its tasks come from many repos, where these come from one.

## Seams
- `ARMS`, `scoreRun` and `formatSummary` in `scripts/bench/tool-ab.mjs`, and its launch through a stub host → `tests/bench-tool-ab.test.ts`
- A real-fix task's `prepare` and `verify` → `tests/bench-real-fix-tasks.test.ts`
- A changing-file task's `prepare` and `verify` → `tests/bench-changing-file-tasks.test.ts`
- Real artifact: the pilot and the full run on Pi 1.11.0 from the bench-host cache, with `pi-claude-header`

## Slices
1. **Four setups run** — delivers the four arms, the `answer-reached` failure, the provider extensions' commits in `run.json`, and wall time, output tokens and passes per task in `summary.md` · proof: done-when checks 1 and 4, red first; the four arms launched on Pi 1.11.0 with a local stand-in model, no paid call · blocked-by — · status done
   `tool-ab.mjs` has the four arms, `answer-reached`, provider commits in `run.json` and the new `summary.md` columns and table · deviation: also scores the edits a `codemode` script makes, unseen before, and a resume now sees untracked files' contents · evidence: 24 tests red then green, 2862 pass; the four arms on Pi 1.11.0 with a stand-in model declared exactly check 1's tools, and the three with `codemode` failed as `answer-reached` on a path a script joined · #390
2. **Past fixes become tasks** — delivers the 16 `real-fix` tasks, chosen from the 27 for tests that accept any correct fix · proof: done-when check 2, each prompt read against its hidden tests · blocked-by — · status done
   `--tasks real-fix` runs the 16, each scored by its fix's own tests, laid over the workspace with fresh packages once the model stops; why the other 11 are out is in `d9c545f6` · deviation: a check that throws, in any set, now fails its run instead of ending the batch · evidence: each task's hidden tests fail on its starting tree and pass with its fix, 2908 pass; the spec review read all 16 prompts against their tests and found nothing missing; on Pi 1.11.0 with a stand-in model, a run that applied the fix passed and one that didn't failed, in all four arms · #391
3. **Files change midway in tasks** — delivers the 4 `changing-file` tasks · proof: done-when check 3 · blocked-by — · status active
   - **Goal:** done-when check 3: `--tasks changing-file` selects 4 tasks, each an edit, a command that rewrites that file, then a second edit to it; the reference solution passes, and one that undoes the command's changes fails.
   - **Assumptions:** each task rewrites its file another way, so no one tool's weak spot decides the set. The prompt says what the command does and that the steps go in order, never to read the file again. The second edit needs what the command wrote, so doing it early fails. Any route to the right bytes passes, one script doing all three steps too. A stray file left behind is no failure: it undoes nothing.
   - **The 4:** `format-regions`, a formatter re-indents a settings file and splits its long lists, then a comment goes on one list item (every line changes); `release-changelog`, a release script puts a new empty section on top, then an entry goes in it (lines move, headings repeat); `migrate-queues`, a JSON config moves to a new version, then a field only that version has is set (the shape changes); `number-errors`, a script sorts an error table and gives a new entry its code, then that code goes in a list below (lines trade places, and the code must be read).
   - **Design:** chosen, each task is a folder (`start/`, and `expected/` holding only the changed file) and a prompt, judged byte for byte by `verifyTree`, as an Explicit Edit task is; other, a checker written per task, as `locate-tasks/` has. The chosen reads simpler: the right answer is a file, and no checker can miss a change it didn't think of. Its cost: each prompt must fix the exact text, position and spacing.
   - **Reach:** `scripts/bench/changing-file-tasks/` (new: `tasks.mjs`, `tasks.d.mts`, four folders); in `scripts/bench/tool-ab.mjs` `changingFileTask` (new), `selectTasks`, `SETS` and the header; `tool-ab.d.mts` (`TaskSet`, `changingFileTask`); `tests/bench-changing-file-tasks.test.ts` (new) and `tests/bench-tool-ab.test.ts` (task names); `docs/tool-cost.md` § A/B arms. By `git grep` of `real-fix` and `locate-tasks`; its one other hit, `.github/workflows/pi-compatibility.yml`, names tests that read past commits, which this one doesn't. `scripts/bench/` isn't in the npm package. Stored `results.jsonl` files keep their `set` values.
   - **Behaviors:** red first: `--list --tasks changing-file` prints the 4, no Explicit Edit checkout needed (done-when 3); per task, a clean git workspace; the two edits with the prompt's own command between them give the expected file, written out by hand and not by the harness; the tree at the start, after the first edit and after the command each fail; a solution that writes back the file as it was before the command, both edits in it, fails; a stray file passes, a changed script fails. Pins: the other sets list as before.
   - **Proof:** `npm test -- tests/bench-changing-file-tasks.test.ts tests/bench-tool-ab.test.ts`, red first; the 4 tasks run through `tool-ab.mjs` on Pi 1.11.0, one solved by the stand-in model over the four arms ($0), then all 4 by `gpt-6-luna` in `bash-only` and `hashline-codemode` under `--max-cost 0.05`, to see that a real model reads each prompt as meant. That number decides one thing: a task failed for a reason the prompt left open is reworded. `npm test && npm run typecheck`.
4. **Pilot shows the real cost** — delivers the pilot, its traces read for unfair tasks, and the projected cost and length of the full run · proof: done-when check 5; it ends in a stop for the owner's go · blocked-by 1, 2, 3 · status next
   - From slice 1: the published npm package also holds the fixes, and `npm pack pi-hashline-readmap` isn't `answer-reached`; look for it in the traces.
   - From slice 2: the `real-fix` tasks fix Hashline itself, so `hashline-codemode`'s tool texts already describe the fixed behaviour; look in its traces for an answer taken from them.
   - From slice 2: each `real-fix` run spends about 10 s outside the model copying packages and running tests, and `--timeout` defaults to 300 s; count the first in the full run's length, and check no run was cut off by the second.
5. **Full run is recorded** — delivers the run, `docs/tool-ab-hashline-worth/` and the section in `docs/tool-cost.md` · proof: done-when check 6, the section's tables equal to `summary.md` · blocked-by 4 · status next

## Not yet specified
- Whether a task every arm passes on every model in the pilot is swapped for a harder one: the owner's call at the pilot's stop.
- Whether the gaps hold at `high` thinking, which the owner works at.

## Out of scope
- A ruling or recommendation, and any change to Hashline's tools or defaults: the owner decides from the numbers.
- GPT models: in the owner's setup they run on `pi-codex-conversion`'s own tools and never see Hashline.
- Other thinking levels, other repositories' code, long sessions of many prompts, and `npm publish`.
- The blind review and spread rule of read-edit-ab (Read and edit are measured against the alternatives), and its follow-up on their scripts: with no ruling, this run needs neither.

## Decisions
- Owner, 2026-12-25 (chat): Opus, Sonnet and Haiku; `pi-claude-header` loaded; `low` thinking for each; the decision is the owner's after the run, by no rule set beforehand.
- [0005 One tested host](../decisions/0005-one-tested-host.md): the run uses the locked Pi, 1.11.0.
- [0010 Read, edit and write stay Hashline's](../decisions/0010-read-edit-write-stay-hashline.md), which leaves a later Opus or thinking-on run open. In its run bash kept Hashline's `grep`, `ast_search` and `nu`, so bash alone was never tested.
- What others found: arXiv 2609.20804 (bash alone was better and cheaper on its strongest Nemotron, much worse on Mistral Medium), 2608.11386, 2607.10569, 2610.04433; excerpts read, none tests Hashline.
