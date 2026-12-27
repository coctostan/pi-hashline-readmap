---
status: active
---
# Long sessions show whether Hashline helps

This extension gives AI models special tools for reading and editing files. On short tasks they did no better than the plain ones that come with Pi, and usually cost more. Real work is longer: one conversation, many changes, and files that change along the way. This arc tests that, so the owner can decide whether the extension is worth keeping and making cheaper, or whether to go back to Pi's own tools.

## Destination
A recorded run of `scripts/bench/tool-ab.mjs`, each session once, in which one session makes eight past fixes in a row while the code moves on between them, `hashline-codemode` against `pi-codemode`, on Claude Opus 5.6 and Sonnet 5.6 at `high` thinking, its numbers in `docs/tool-cost.md`, with no ruling.

## Done when
- [ ] `--tasks long-session` selects 2 sessions of 8 past fixes, the 16 `real-fix` tasks in commit order. One Pi process takes a session's 8 prompts, each sent once the answer before it is judged; before each, the workspace becomes the next fix's starting tree, less `space/`, and the prompt says that the last change was merged with other work — verified by `npm test -- tests/bench-long-session-tasks.test.ts` (ran at shape: no such test file; `--list --tasks long-session` gave `Unknown task id: long-session`)
- [ ] Each fix is judged by its own hidden tests, a failed one doesn't end its session, and `results.jsonl` holds for each its place in the session, pass, cost, tokens, prompt size, `read` and `edit` calls, refused edits, and stale-view edits: `edit` calls on a file that a move changed after the session last read or edited it, refused or landed — verified by `npm test -- tests/bench-tool-ab.test.ts tests/bench-long-session-tasks.test.ts` (ran at shape: no such second file, and no `place` or stale-view field in `tool-ab.mjs`)
- [ ] The prompts of `find-odd-names` and `own-edits-keep-anchors` state everything their hidden tests expect, the kept reading of `\` as `/` and the rest of the moved-lines note included — verified by `npm test -- tests/bench-real-fix-tasks.test.ts` and a dated read of both against their tests (ran at shape: neither prompt says it, as `docs/tool-cost.md` records)
- [ ] The pilot is recorded: both sessions once per arm and model, 8 sessions, at most $80 by its `run.json`, and the owner has answered its passes and costs with a go, a change or a stop — verified by that `run.json` and the answer, dated
- [ ] The pilot stands as the recorded run. A section of `docs/tool-cost.md`, `## Long sessions, 2026-12-27`, gives, per model and arm, passes, cost, refused and stale-view edits and reads, each also by place in the session, and how large a gap one run of each session can show; it says that no fix failed, that the stale-view count misses edits made through bash, and why no full run followed; it recommends nothing — verified by its tables set against `docs/tool-ab-long-sessions/pilot/summary.md` by a script, and a read of the section, dated (ran at reshape, 2026-12-27: `git grep -n '^## Long sessions' -- docs/tool-cost.md` printed nothing)
- [ ] `AGENTS.md` says to send pi-codegraph a handoff before changing the line hash, `src/hashline.ts`'s path or the names `computeLineHash` and `ensureHashInit` — verified by `git grep -n 'computeLineHash.*pi-codegraph' -- AGENTS.md` (ran at shape: nothing)
- [ ] The extension itself is unchanged: `git diff --stat ee368643 -- src index.ts prompts` prints nothing, and `npm test && npm run typecheck` pass — verified by those commands (ran at shape: nothing; 652 files, 2931 passed, 147 skipped, `typecheck` clean)

## Now
Slice 5 (Docs give the pilot's numbers) is active on `long-sessions/05-docs-give-the-pilots-numbers`. Next: write the section and set its tables against `summary.md`.

## Design
- **Chosen:** `lib.mjs` gains a runner that keeps one Pi open in `--mode rpc` and sends it prompt after prompt, waiting for `agent_settled`. A `long-session` task is a list of `real-fix` tasks: its runner prepares the first tree, then for each fix prompts, runs that fix's `verify`, and puts the next starting tree in place. A session is one job for the cap and the schedule; it writes one result line per fix. Probed at shape on Pi 1.11.0 with `gpt-6-luna`: two prompts in one process, the file changed between them, and both arms' `edit` refused the outdated line.
- **Other:** one `pi -p` per prompt on a saved session file, reusing `runPi` as it is.
- **Simpler by reader load:** the other, but it measures something else: Hashline keeps what it showed the model in memory, so a new process per prompt would drop the very state that long sessions test, which no real session does.

## Seams
- The session runner in `scripts/bench/lib.mjs`, through a stub host → `tests/bench-lib.test.ts`
- A long-session task's trees, prompts and judging → `tests/bench-long-session-tasks.test.ts`
- `scoreRun`, `formatSummary` and the launch in `scripts/bench/tool-ab.mjs`, through a stub host → `tests/bench-tool-ab.test.ts`
- The two reworded prompts → `tests/bench-real-fix-tasks.test.ts`
- Real artifact: the pilot on Pi 1.11.0 from the bench-host cache, with `pi-claude-header`

## Slices
1. **Two prompts state everything** — delivers the reworded `find-odd-names` and `own-edits-keep-anchors` prompts, `docs/tool-cost.md` saying that its recorded run used the old ones · proof: done-when check 3 · blocked-by — · status done
   both prompts now end in a list of what stays, `\` read as `/` and the moved-lines note among it, and `docs/tool-cost.md` dates the rewording · deviation: the list also states what the tests keep that the plan's read missed: how an fd error reads, folders fd prints without a slash, long listings, and rows a refused edit shows · evidence: both read against their hidden tests on 2026-12-27, by me and by the spec review, whose three medium findings are fixed, those fixes unreviewed; `tests/bench-real-fix-tasks.test.ts` passes; 12 of 12 live Haiku runs passed, $0.19, too few to compare with the old wording; 2931 pass, `typecheck` clean · #398
2. **A session holds eight fixes** — delivers the `long-session` set, the runner, the move between fixes and a result line per fix with its place, pass, cost, tokens and prompt size · proof: done-when check 1, red first; a live two-fix session in each arm on `gpt-6-luna` · blocked-by 1 · status done
   `--tasks long-session` runs 8 past fixes in one Pi, judged one by one, the workspace moved on between them, a result line per fix · deviation: the live proof ran whole sessions, not two fixes; a session whose Pi has gone or whose move failed records its later fixes failed without testing them; `--resume` refuses a partly recorded session · evidence: 16 new tests, red first, 24 mutations of the new code all red; on `gpt-6-luna` `older-fixes` in both arms, then `newer-fixes` with Hashline on the final code, $0.16: one session each, the prompt grown to 69,000–83,000 tokens by the eighth fix, one real timeout aborted and the session gone on; `npm test` 2947 passed, `typecheck` clean; the review's high fixed, its second fix unreviewed · #399
3. **Summary shows where a session strains** — delivers the reads, refused edits and stale-view edits of each fix, and `summary.md`'s table by place in the session · proof: done-when check 2, red first, the stale-view count checked by hand on the live traces of slice 2 (A session holds eight fixes) · blocked-by 2 · status done
   each fix's result line lists its edits on an outdated view of a file, refused or landed, and whether another call had named the file since; `summary.md` has a table by place in the session · deviation: the wiring was written before its test; one more live session than planned, since the review's fixes changed how a move is listed · evidence: the count matches the one by hand on six live `gpt-6-luna` sessions, three of slice 2 (A session holds eight fixes) and three new ones ($0.17), Pi's arm 2, 2 and 0, Hashline's 1, 5 and 0, the last fix of one counted with the answer in view; 27 of 29 mutations red, the other two change no result; `npm test` 2958 passed, `typecheck` clean; the review's highs fixed, the second fix of one unreviewed · #400
4. **Pilot shows whether it tells** — delivers the pilot, its traces read for unfair steps, and the projected cost of the full run · proof: done-when check 4; it ends in a stop for the owner's answer, and when all 64 fixes pass its first option is a harder session or none · blocked-by 3 · status done
   8 sessions for $53.98 in 2 hours 18 minutes: all 64 fixes passed in both arms, so the pilot can't tell them apart by passes, and Pi's arm edited through bash, so nor by stale views; the owner, told that a full run would cost about $108 more, picked none, 2026-12-27 · deviation: the provider ran from a clone at `80b98d0c`, its repository being changed meanwhile; no fix failed, so no prompt was read against a failed test · evidence: `docs/tool-ab-long-sessions/pilot/`; no timeout, provider error, outside answer or compaction; the 7 stale-view edits read one by one, 6 landed and 1 refused, then made right; `npm test` 2958 passed, `typecheck` clean; the review's medium fixed, unreviewed · #401
5. **Docs give the pilot's numbers** — delivers the section in `docs/tool-cost.md` · proof: done-when check 5 · blocked-by 4 · status active
   - **Goal:** done-when check 5: `## Long sessions, 2026-12-27` in `docs/tool-cost.md` gives the pilot's numbers per model and arm and by place, and how large a gap one run of each session can show, and recommends nothing.
   - **Assumptions:** the section takes the shape of § Bash alone, plain Pi and Hashline, 2026-12-26: command, results, gap, beside the numbers, bounds. Means per fix as `summary.md` has them, counts from `results.jsonl` where a mean hides them. A figure that is the same in every row, such as passes by place, is said in a sentence.
   - **From slice 3, taken in:** a retry after a refused stale edit counts again, marked `named`, though Hashline's refusal shows the current lines and Pi's doesn't, so Hashline's count can run high; the section gives stale edits with and without the `named` ones, and says so.
   - **From slice 4, taken in:** a session's eight fixes aren't independent, so the gap comes from the two sessions' own cost ratios, Hashline over Pi's, 1.18 and 1.12 on Opus and 1.02 and 1.05 on Sonnet: a 95% interval over 2 sessions, as the run before had over its tasks. For passes, the failure rate that 16 of 16 still allows, if every fix stands alone and if a session's fixes fall together.
   - **Reach:** `docs/tool-cost.md`: the new section at its end, and the bullet on `TMPDIR` in § A/B arms, whose naming of the one recorded run that had both stops being true. `docs/tool-ab-long-sessions/pilot/README.md`: a link to the section, as the other run records have. Excluded, from `git grep 'tool-cost.md\|tool-ab-'`: `README.md` and `docs/benchmarking.md` link the file, not its runs; `CHANGELOG.md` is history; `package.json` already keeps `docs/tool-ab-*/` out of the package.
   - **The numbers:** they settle nothing here; the owner decides from them later. Noise: one run of each session.
   - **Proof:** a scratch script reads the section's tables and sets every cell against `summary.md`, and the sessions' costs, ratios and counts against `results.jsonl`; it is seen red on a changed cell. Then a read of the section against check 5's list, dated. No new behavior, so no new test and no drive; `npm test && npm run typecheck` once.
6. **pi-codegraph hears before the hash changes** — delivers the `AGENTS.md` line that `codegraph:space/handoffs/2026-11-02-codegraph-ci-checks-hashline.md` asks for · proof: done-when check 6 · blocked-by — · status next

## Not yet specified
- Nothing left: the pilot counted 7 stale-view edits, and the harder session is out of scope.

## Out of scope
- A ruling or recommendation, and any change to Hashline's tools, defaults or cost: the owner decides from the numbers, and a next arc builds it.
- Haiku, GPT and Gemini models; bash alone; other repositories' code; compaction, which none of the owner's sessions of the last 30 days reached.
- Edits made through bash in the stale-view count, which reads `edit` calls alone; the section says so, since Pi's arm edited mostly through bash.
- A harder session (longer, fixes that build on the model's own code, or files changed in the middle of a fix) and more repeats of these: every fix of the pilot passed.
- #377's map-first reads, Pi 1.12.0 and `npm publish`.
- The other follow-ups of hashline-worth (Hashline is tested against bash and plain Pi): the past-fix tests on every `npm test`, `answerCall` and `providerSource`.

## Decisions
- Owner, 2026-12-26 (chat): long sessions before any cost cut, the hash kept as it is; Opus 5.6 and Sonnet 5.6, not Gemini 4 Neon; eight fixes a session at `high` thinking; a pilot, its cap raised past $40, then the owner's cap for the full run; the owner decides from the numbers.
- Owner, 2026-12-27 (chat), on the pilot's 64 passes of 64: no harder session and no full run; the pilot is the recorded run.
- [0010 Read, edit and write stay Hashline's](../decisions/0010-read-edit-write-stay-hashline.md) stands until then.
- [0005 One tested host](../decisions/0005-one-tested-host.md): the run uses the locked Pi, 1.11.0.
- Taken from hashline-worth's follow-ups: its leftover on `high` thinking and the two prompts.

## Stops
- slice 4 (Pilot shows whether it tells) · 2026-12-27 · answered 2026-12-27: 1
  why: the pilot is done and all 64 fixes passed in both arms, so the full run, about $108 more, can show a gap in cost but hardly one in passes
  needs: the owner's go, change or stop on the full run, and its cap if it goes
  1. No harder session and no full run, $0 → reshape: the Destination and "The full run is recorded" name the pilot as the recorded run, slice 5 (Full run is recorded) becomes the pilot's section in `docs/tool-cost.md`; then land slice 4 from step 6
  2. A harder session first → reshape: "Not yet specified"'s harder session becomes a slice with its own pilot and cap, ahead of slice 5; then land slice 4 from step 6
  3. Go as shaped, 3 repeats, cap $210 → write that cap into "The full run is recorded", then land slice 4 from step 6; slice 5 resumes the pilot from `ec078a21`
