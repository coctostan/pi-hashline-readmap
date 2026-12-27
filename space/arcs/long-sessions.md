---
status: active
---
# Long sessions show whether Hashline helps

This extension gives AI models special tools for reading and editing files. On short tasks they did no better than the plain ones that come with Pi, and usually cost more. Real work is longer: one conversation, many changes, and files that change along the way. This arc tests that, so the owner can decide whether the extension is worth keeping and making cheaper, or whether to go back to Pi's own tools.

## Destination
A recorded run of `scripts/bench/tool-ab.mjs` in which one session makes eight past fixes in a row while the code moves on between them, `hashline-codemode` against `pi-codemode`, on Claude Opus 5.6 and Sonnet 5.6 at `high` thinking, its numbers in `docs/tool-cost.md`, with no ruling.

## Done when
- [ ] `--tasks long-session` selects 2 sessions of 8 past fixes, the 16 `real-fix` tasks in commit order. One Pi process takes a session's 8 prompts, each sent once the answer before it is judged; before each, the workspace becomes the next fix's starting tree, less `space/`, and the prompt says that the last change was merged with other work — verified by `npm test -- tests/bench-long-session-tasks.test.ts` (ran at shape: no such test file; `--list --tasks long-session` gave `Unknown task id: long-session`)
- [ ] Each fix is judged by its own hidden tests, a failed one doesn't end its session, and `results.jsonl` holds for each its place in the session, pass, cost, tokens, prompt size, `read` and `edit` calls, refused edits, and stale-view edits: `edit` calls on a file that a move changed after the session last read or edited it, refused or landed — verified by `npm test -- tests/bench-tool-ab.test.ts tests/bench-long-session-tasks.test.ts` (ran at shape: no such second file, and no `place` or stale-view field in `tool-ab.mjs`)
- [ ] The prompts of `find-odd-names` and `own-edits-keep-anchors` state everything their hidden tests expect, the kept reading of `\` as `/` and the rest of the moved-lines note included — verified by `npm test -- tests/bench-real-fix-tasks.test.ts` and a dated read of both against their tests (ran at shape: neither prompt says it, as `docs/tool-cost.md` records)
- [ ] The pilot is recorded: both sessions once per arm and model, 8 sessions, at most $80 by its `run.json`, and the owner has answered its passes and costs with a go, a change or a stop — verified by that `run.json` and the answer, dated
- [ ] The full run is recorded: 2 sessions × 2 arms × 2 models × 3 repeats, within the cap the owner set, the pilot its first repeat when nothing it ran on changed since. A section of `docs/tool-cost.md` gives, per model and arm, passes, cost, refused and stale-view edits and reads, each also by place in the session, the edits that landed in the wrong place in the failed fixes' traces, and how large a gap the run can show; it recommends nothing — verified by that `run.json` in `docs/tool-ab-long-sessions/` and a read of the section, dated (ran at shape: no such directory)
- [ ] `AGENTS.md` says to send pi-codegraph a handoff before changing the line hash, `src/hashline.ts`'s path or the names `computeLineHash` and `ensureHashInit` — verified by `git grep -n 'computeLineHash.*pi-codegraph' -- AGENTS.md` (ran at shape: nothing)
- [ ] The extension itself is unchanged: `git diff --stat ee368643 -- src index.ts prompts` prints nothing, and `npm test && npm run typecheck` pass — verified by those commands (ran at shape: nothing; 652 files, 2931 passed, 147 skipped, `typecheck` clean)

## Now
Slice 3 (Summary shows where a session strains) is active, on branch `long-sessions/03-summary-by-place`. Next: build it from its plan.

## Design
- **Chosen:** `lib.mjs` gains a runner that keeps one Pi open in `--mode rpc` and sends it prompt after prompt, waiting for `agent_settled`. A `long-session` task is a list of `real-fix` tasks: its runner prepares the first tree, then for each fix prompts, runs that fix's `verify`, and puts the next starting tree in place. A session is one job for the cap and the schedule; it writes one result line per fix. Probed at shape on Pi 1.11.0 with `gpt-6-luna`: two prompts in one process, the file changed between them, and both arms' `edit` refused the outdated line.
- **Other:** one `pi -p` per prompt on a saved session file, reusing `runPi` as it is.
- **Simpler by reader load:** the other, but it measures something else: Hashline keeps what it showed the model in memory, so a new process per prompt would drop the very state that long sessions test, which no real session does.

## Seams
- The session runner in `scripts/bench/lib.mjs`, through a stub host → `tests/bench-lib.test.ts`
- A long-session task's trees, prompts and judging → `tests/bench-long-session-tasks.test.ts`
- `scoreRun`, `formatSummary` and the launch in `scripts/bench/tool-ab.mjs`, through a stub host → `tests/bench-tool-ab.test.ts`
- The two reworded prompts → `tests/bench-real-fix-tasks.test.ts`
- Real artifact: the pilot and the full run on Pi 1.11.0 from the bench-host cache, with `pi-claude-header`

## Slices
1. **Two prompts state everything** — delivers the reworded `find-odd-names` and `own-edits-keep-anchors` prompts, `docs/tool-cost.md` saying that its recorded run used the old ones · proof: done-when check 3 · blocked-by — · status done
   both prompts now end in a list of what stays, `\` read as `/` and the moved-lines note among it, and `docs/tool-cost.md` dates the rewording · deviation: the list also states what the tests keep that the plan's read missed: how an fd error reads, folders fd prints without a slash, long listings, and rows a refused edit shows · evidence: both read against their hidden tests on 2026-12-27, by me and by the spec review, whose three medium findings are fixed, those fixes unreviewed; `tests/bench-real-fix-tasks.test.ts` passes; 12 of 12 live Haiku runs passed, $0.19, too few to compare with the old wording; 2931 pass, `typecheck` clean · #398
2. **A session holds eight fixes** — delivers the `long-session` set, the runner, the move between fixes and a result line per fix with its place, pass, cost, tokens and prompt size · proof: done-when check 1, red first; a live two-fix session in each arm on `gpt-6-luna` · blocked-by 1 · status done
   `--tasks long-session` runs 8 past fixes in one Pi, judged one by one, the workspace moved on between them, a result line per fix · deviation: the live proof ran whole sessions, not two fixes; a session whose Pi has gone or whose move failed records its later fixes failed without testing them; `--resume` refuses a partly recorded session · evidence: 16 new tests, red first, 24 mutations of the new code all red; on `gpt-6-luna` `older-fixes` in both arms, then `newer-fixes` with Hashline on the final code, $0.16: one session each, the prompt grown to 69,000–83,000 tokens by the eighth fix, one real timeout aborted and the session gone on; `npm test` 2947 passed, `typecheck` clean; the review's high fixed, its second fix unreviewed · #399
3. **Summary shows where a session strains** — delivers the reads, refused edits and stale-view edits of each fix, and `summary.md`'s table by place in the session · proof: done-when check 2, red first, the stale-view count checked by hand on the live traces of slice 2 (A session holds eight fixes) · blocked-by 2 · status active
   - From slice 2: the live traces are in this Mac's `tmp/bench-results/long-sessions-live/`; by a rough look at `read`, `edit` and `write` calls, `older-fixes` used a file again after a move changed it twice in Pi's arm and once in Hashline's, so count those by hand.
   - Goal: the rest of done-when check 2 (`read` and `edit` calls, refused edits and stale-view edits of each fix), and the numbers by place that check 5's section needs.
   - Assumptions: a move changed a file when its bytes as the model left them, before the hidden tests arrive, differ from the next starting tree's. The session has seen a file once a `read`, `edit` or `write` of it landed; a refused one shows nothing sure, so a retry without a new read counts again. An `edit` is judged by what the session had seen when the call was made, so one sent beside its `read` still counts. A file seen since only through `grep` or bash counts too, by the check's own words, but both arms do that often, so each stale-view edit also says whether another call had named the file since the move: the true number lies between. Which files a move changed goes into the next fix's trace, so the count can be made again from the traces alone.
   - Reach: `scripts/bench/confusion.mjs` and `.d.mts` (`messagesOf`, `touches` lifted out of `scoreSession`, new `scoreStaleEdits`); `scripts/bench/tool-ab.mjs` and `.d.mts` (`runOne`'s session, `METRICS`, `summarizeRuns` also by place, `formatSummary`, `RunResult`, `SummaryRow`, the header); `docs/tool-cost.md` § A/B arms and its Bounds; tests: `tests/bench-confusion.test.ts`, `tests/bench-tool-ab.test.ts`, `tests/bench-long-session-tasks.test.ts`. Old result files lack the new fields, and `docs/tool-ab-*/`'s `verdict.mjs` and `gaps.mjs` read them through `summarizeRuns`: their output must stay as it is.
   - Behaviors, each red first, expected values from done-when check 2 and hand-made traces: an edit of a file read in fix 1 and changed by the move counts, refused or landed; none counts for a file the move left alone, one read or written again since, or one never seen; a refused read is no view; a file changed by a later move counts though the next one left it alone; a codemode script's calls count; `named` marks a file that grep or bash named since; through the stub host, the files a move changed are those `git diff` gives between the two trees, a model's own unmerged change among them; `results.jsonl` holds `staleEdits` per fix; `summary.md` gives each model and arm a row for the whole session and one per place, and no such table without a session. Pins: other sets' rows and tables, the old records' scripts.
   - Proof: `npm test -- tests/bench-tool-ab.test.ts tests/bench-long-session-tasks.test.ts tests/bench-confusion.test.ts`, then the full checks; the three live traces counted by hand before the code runs on them: Pi's arm 2 (fix 3 refused, fix 5 landed), Hashline's `older-fixes` 1 (fix 5 landed), `newer-fixes` 0; one live `older-fixes` session on `gpt-6-luna` (about $0.05, cap $1), its `summary.md` and changed files read. Its passes settle nothing.
4. **Pilot shows whether it tells** — delivers the pilot, its traces read for unfair steps, and the projected cost of the full run · proof: done-when check 4; it ends in a stop for the owner's answer, and when all 64 fixes pass its first option is a harder session or none · blocked-by 3 · status next
   - From slice 1: the other 14 prompts were read on 2026-12-26 less strictly than the review read these two, so one may leave unsaid a behaviour its tests keep; when a pilot fix fails, read its prompt against the failed test first.
   - From slice 2: `--timeout` counts per fix and defaults to 300 s, which one `gpt-6-luna` fix hit; choose the pilot's for `high` thinking, and read each timed-out fix's cost as too low, since a request cut off reports no tokens.
   - From slice 2: a provider error that Pi retried with success still fails its fix, as in every task set; look for `provider-error` among the pilot's failures before counting them.
5. **Full run is recorded** — delivers the run, `docs/tool-ab-long-sessions/` and the section in `docs/tool-cost.md` · proof: done-when check 5, the section's tables equal to `summary.md` · blocked-by 4 · status next
6. **pi-codegraph hears before the hash changes** — delivers the `AGENTS.md` line that `codegraph:space/handoffs/2026-11-02-codegraph-ci-checks-hashline.md` asks for · proof: done-when check 6 · blocked-by — · status next

## Not yet specified
- What a harder session would be, if the pilot's fixes all pass: longer, fixes that build on the model's own code, or files changed in the middle of a fix.
- A file that a fix edits had just been moved on in 6 of the 14 later fixes (4 in the older session, 2 in the newer, measured at shape), so stale views may be few; the pilot counts them.

## Out of scope
- A ruling or recommendation, and any change to Hashline's tools, defaults or cost: the owner decides from the numbers, and a next arc builds it.
- Haiku, GPT and Gemini models; bash alone; other repositories' code; compaction, which none of the owner's sessions of the last 30 days reached.
- Edits made through bash in the stale-view count, which reads `edit` calls alone; the section says so, since Pi's arm edited mostly through bash.
- #377's map-first reads, Pi 1.12.0 and `npm publish`.
- The other follow-ups of hashline-worth (Hashline is tested against bash and plain Pi): the past-fix tests on every `npm test`, `answerCall` and `providerSource`.

## Decisions
- Owner, 2026-12-26 (chat): long sessions before any cost cut, the hash kept as it is; Opus 5.6 and Sonnet 5.6, not Gemini 4 Neon; eight fixes a session at `high` thinking; a pilot, its cap raised past $40, then the owner's cap for the full run; the owner decides from the numbers.
- [0010 Read, edit and write stay Hashline's](../decisions/0010-read-edit-write-stay-hashline.md) stands until then.
- [0005 One tested host](../decisions/0005-one-tested-host.md): the run uses the locked Pi, 1.11.0.
- Taken from hashline-worth's follow-ups: its leftover on `high` thinking and the two prompts.
