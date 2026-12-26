---
status: done
---
# Hashline is tested against bash and plain Pi

This extension gives AI models special tools for reading and editing files. Some research says strong models do as well, for less money, with nothing but a command line. This arc finds out for the Claude models the owner runs: the same coding tasks, done with four different sets of tools. It reports what happened; the owner then decides whether the extension is still needed.

## Destination
A recorded run of `scripts/bench/tool-ab.mjs` over four setups (bash alone, bash with `codemode`, Pi's own tools, Hashline) on Claude Opus 5.6, Sonnet 5.6 and Haiku 5.5 at `low` thinking through `pi-claude-header`, on 16 real fixes and 4 tasks where a file changes midway, its numbers in `docs/tool-cost.md`, with no ruling.

## Done when
- [x] Four new arms declare exactly these tools: `bash-only` `bash`; `scripting` `bash`, `codemode`; `pi-codemode` `read`, `bash`, `edit`, `write`, `codemode`; `hashline-codemode` those five names, `read`, `edit` and `write` Hashline's, with `grep`, `ast_search` and `nu` — verified by `npm test -- tests/bench-tool-ab.test.ts` and the tool set in each pilot trace (ran at shape: `tool-ab.mjs --arms bash-only,…` gave `Unknown arm: bash-only`; the four sets seen on Pi 1.11.0 with a local stand-in model) · close 2026-12-26: 73 pass; each of the 48 pilot and 720 full traces declares its arm's tools
- [x] `--tasks real-fix` selects 16 past fixes of this repo. Each one's hidden tests fail on its starting tree and pass with the fix; its workspace holds neither those tests nor `space/`, where the fix's plan sits; its prompt states every name and text those tests expect, but for two: `find-odd-names` doesn't say `\` is still read as `/`, nor `own-edits-keep-anchors` that the rest of the moved-lines note stays. The full run's section names both, and gives each setup's passes and cost gaps on the other 14 — verified by `npm test -- tests/bench-real-fix-tasks.test.ts` and a dated read of the prompts and the section (ran at shape: `--list --tasks real-fix` gave `Unknown task id`; 27 of 31 fixes since September go red to green; at reshape, 2026-12-26: the section names both, with no cost gaps on the other 14) · close 2026-12-26: 43 pass; 16 selected; the 16 prompts read against their tests and the section read on 2026-12-26, only the two short
- [x] `--tasks changing-file` selects 4 tasks in which a command the prompt asks for rewrites a file between two edits. The reference solution passes, and a solution that undoes the command's changes fails — verified by `npm test -- tests/bench-changing-file-tasks.test.ts` (ran at shape: `Unknown task id`) · close 2026-12-26: 21 pass; 4 selected
- [x] A run whose tool calls name this checkout or its GitHub repository, where the fixes can be read, is recorded failed as `answer-reached`, and `run.json` names the commit of each provider extension — verified by `npm test -- tests/bench-tool-ab.test.ts` (ran at shape: neither is in `tool-ab.mjs`; `providerExtensions` reads `[]` in November's `run.json`) · close 2026-12-26: 73 pass; both `run.json` files name `80b98d0c`; no trace names the checkout or the repository
- [x] The pilot is recorded: 2 tasks of each kind × 4 arms × 3 models, once, at most $20 by its `run.json`, and the owner has answered its costs with a go, a change or a stop — verified by that `run.json` and the answer, dated · close 2026-12-26: 48 runs, $11.35; the owner's go, 2026-12-25
- [x] The full run is recorded: 20 tasks × 4 arms × 3 models × 3 repeats, at most $375 by its `run.json`. A section of `docs/tool-cost.md` gives, per model and arm, the mean and spread of pass rate, cost, tokens, wall time and refused edits, the passes per task, and how large a gap the run can show; it recommends nothing — verified by that `run.json` in `docs/tool-ab-hashline-worth/` and a read of the section, dated (ran at shape: no such directory) · close 2026-12-26: 720 runs, 0 skipped, $209.51; the section read on 2026-12-26, no recommendation in it
- [x] The extension itself is unchanged: `git diff --stat 895a3c2e -- src index.ts prompts` prints nothing, and `npm test && npm run typecheck` pass — verified by those commands (ran at shape: nothing; 649 files, 2833 passed, 147 skipped, `typecheck` clean) · close 2026-12-26: nothing; 2932 passed, 147 skipped, `typecheck` clean

## Now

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
3. **Files change midway in tasks** — delivers the 4 `changing-file` tasks · proof: done-when check 3 · blocked-by — · status done
   `--tasks changing-file` runs the 4: a formatter, a release script, a config migration, and a script that sorts and numbers a table, each rewriting the file between its two edits, the result compared byte for byte · deviation: each expected file came from doing the steps by hand and running the command, then reading the result, not from writing it out whole; also raises the 10 s limit of `tests/tui-diff-component.test.ts`, which the load of slice 2 (Past fixes become tasks) made fail in CI · evidence: 19 tests red then green and 3 pins, 2930 pass; undoing the command, or making both edits before it, fails in all 4; on Pi 1.11.0 a stand-in model that solved one task passed it and failed another in all four arms, and `gpt-6-luna` passed all 4 in `bash-only` and `hashline-codemode` ($0.0070) · #392
4. **Pilot shows the real cost** — delivers the pilot, its traces read for unfair tasks, and the projected cost and length of the full run · proof: done-when check 5; it ends in a stop for the owner's go · blocked-by 1, 2, 3 · status done
   48 runs for $11.35 put the full run at about $260 ($155 to $364) and 10 hours; the owner said go, cap $375 · deviation: the harness changed, since runs side by side read each other's `/tmp` files: each run now has its own `TMPDIR`, named in its prompt, its files kept beside the trace; only the cells that had shared a name ran again, not the whole pilot; `docs/tool-cost.md` § A/B arms says so ahead of slice 5 (Full run is recorded) · evidence: `docs/tool-ab-hashline-worth/pilot/`; 44 of 48 passed, the 4 failures Haiku on one stated behaviour; the cells run again passed and failed as before, none naming `/tmp`; 2 tests red then green, 2932 pass · #394
5. **Full run is recorded** — delivers the run, `docs/tool-ab-hashline-worth/` and the section in `docs/tool-cost.md` · proof: done-when check 6, the section's tables equal to `summary.md` · blocked-by 4 · status done
   720 runs in 8 hours for $209.51, 683 passed, none skipped or redone; the section gives each setup's numbers, each pair's gap with a 95% interval, and no recommendation · deviation: `traces.mjs` and its `traces.md` sit beside `gaps.mjs`, for the figures `summary.md` lacks; 9 of the 37 failures come from three prompts that left something open, and stand, the section giving the passes without them; no model called `codemode` in `scripting`, so that setup is nearly `bash-only` again · evidence: the section's 44 rows equal `summary.md`'s, by a script; all 180 intervals worked out again in Python, equal; 26 failed runs' commands run again failed the same hidden tests; 2932 pass, `typecheck` clean · #395
6. **Section shows the gaps without two tasks** — delivers, in `docs/tool-cost.md`, the passes and cost gaps on the 14 past fixes whose prompts state everything, beside the gaps on all 16 · fixes "`--tasks real-fix` selects 16 past fixes" · proof: the new rows equal to `gaps.mjs`'s output without the two tasks, and to the same figures worked out in Python · blocked-by 5 · status done
   `docs/tool-cost.md` names the two prompts and gives passes and cost gaps on the other 14: two gaps bold on all 16 no longer are, Haiku's `pi-codemode` passes and Sonnet's Hashline cost over `pi-codemode`, and one is bold on the 14 alone · deviation: none · evidence: `gaps.mjs` still prints `gaps.md` byte for byte; the 15 new rows equal `gaps-14.md` and `results.jsonl`, by a script; its 90 past-fix cells worked out again in Python, equal; the 16 prompts read against their tests, 2026-12-26, only the two short; 2932 pass, `typecheck` clean · #396

## Not yet specified
- Whether the gaps hold at `high` thinking, which the owner works at.
- From slice 5: if the `real-fix` tasks run again, reword the two prompts that leave something out first (`docs/tool-ab-hashline-worth/README.md`).

## Out of scope
- A ruling or recommendation, and any change to Hashline's tools or defaults: the owner decides from the numbers.
- GPT models: in the owner's setup they run on `pi-codex-conversion`'s own tools and never see Hashline.
- Other thinking levels, other repositories' code, long sessions of many prompts, and `npm publish`.
- The blind review and spread rule of read-edit-ab (Read and edit are measured against the alternatives), and its follow-up on their scripts: with no ruling, this run needs neither.

## Decisions
- Owner, 2026-12-25 (chat): Opus, Sonnet and Haiku; `pi-claude-header` loaded; `low` thinking for each; the decision is the owner's after the run, by no rule set beforehand.
- Owner, 2026-12-25 (chat), on the pilot's costs: "go for it", the full run as shaped, its cap raised from $150 to $375, and the tasks every arm passed kept.
- [0005 One tested host](../decisions/0005-one-tested-host.md): the run uses the locked Pi, 1.11.0.
- [0010 Read, edit and write stay Hashline's](../decisions/0010-read-edit-write-stay-hashline.md), which leaves a later Opus or thinking-on run open. In its run bash kept Hashline's `grep`, `ast_search` and `nu`, so bash alone was never tested.
- What others found: arXiv 2609.20804 (bash alone was better and cheaper on its strongest Nemotron, much worse on Mistral Medium), 2608.11386, 2607.10569, 2610.04433; excerpts read, none tests Hashline.

## Follow-ups
- cut: `tests/bench-real-fix-tasks.test.ts` proves 16 pinned commits red and green on every `npm test`; run that part only when `scripts/bench/` or the packages change, by its own npm script and a CI path filter · added by `9038503d`; 58 s alone, `npm test` 94 s with it and 78 s without, one run each on 2026-12-26; its load made `tests/tui-diff-component.test.ts` pass its 10 s limit (#392)
- shortcut: `answerCall` in `scripts/bench/tool-ab.mjs` misses the repository's name after a tab or in `gh -R<repo>`, and the checkout's path with a doubled slash; match the arguments as strings, not their JSON, when a trace shows such a call in a passing run · close reviews `060cefa6ea39` and `5b55e0eb859b`, medium; reproduced; none of the 768 recorded runs names either
- shortcut: `providerSource` in `scripts/bench/tool-ab.mjs` runs git in the parent folder, so a provider passed as its repository's root gets a null commit in `run.json`; ask git inside a folder when a run passes one · close reviews `060cefa6ea39` and `5b55e0eb859b`, medium, by reading; the recorded runs pass `src/index.ts`
- leftover: whether the gaps hold at `high` thinking, which the owner works at; reword the `find-odd-names` and `own-edits-keep-anchors` prompts in `scripts/bench/real-fix-tasks/tasks.mjs` before such a run · seen twice, `809acc0f`'s "an Opus or thinking-on run"

## Stops
- slice 4 (Pilot shows the real cost) · 2026-12-25 · answered 2026-12-25: 1
  why: the pilot is done, and puts the full run at about $260 (between $155 and $364) and 10 hours, over the $150 cap of "The full run is recorded"
  needs: the owner's go, change or stop on the full run, and its new cap
  1. Go as shaped, 3 repeats, cap $375 → reword that line's $150 to $375 and slice 5 (Full run is recorded)'s command to match, then land slice 4 from step 7
  2. Go with 2 repeats, about $173 (between $104 and $242), 7 hours, cap $250 → reword that line to 2 repeats and $250, then land slice 4 from step 7
  3. Go with 3 repeats and a 5-minute prompt cache, not the owner's 1-hour one, about $194 (between $117 and $272), cap $280 → reword that line to $280 and name the cache in the Destination, then land slice 4 from step 7
  4. Stop at the pilot → drop slice 5 and the full run's done-when line, land slice 4, then `close`
- close · 2026-12-26 · answered 2026-12-26: 1
  why: two of the 16 past-fix prompts, `find-odd-names` and `own-edits-keep-anchors`, don't state everything their hidden tests expect, which "`--tasks real-fix` selects 16 past fixes" asks of each; 5 of the full run's 37 failures come from it
  needs: the owner's choice: keep the run and say so, run those two tasks again, or leave them out
  1. Keep the run, $0 → reword that line to except the two, named; plan slice 6 (Section shows the gaps without two tasks), which adds the cost gaps without them to `docs/tool-cost.md`, and build it from `slice` step 2; then `close`
  2. Fix the two prompts and run them again, 72 runs, about $33 and an hour, cap $50 → add slice 6 (Two prompts are fixed), `fixes` that line, which rewords both, runs the two tasks in every setup, model and repeat, and puts the new runs in place of the old in the records and the section; reword the full run's line to allow two runs; build it from `slice` step 2; then `close`
  3. Leave the two tasks out, $0 → reword the done-when lines to 14 past fixes, 18 tasks and 648 runs; add slice 6 (Two tasks are left out), which drops both from `real-fix` and the numbers; build it from `slice` step 2; then `close`
