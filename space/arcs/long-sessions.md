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
Slice 4 (Pilot shows whether it tells) is on `long-sessions/04-pilot-shows-whether-it-tells` at `bc02c11b`; the owner picked no harder session and no full run. Next: reshape the Destination, "The full run is recorded" and slice 5 (Full run is recorded) to the pilot, then land slice 4 from step 6.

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
3. **Summary shows where a session strains** — delivers the reads, refused edits and stale-view edits of each fix, and `summary.md`'s table by place in the session · proof: done-when check 2, red first, the stale-view count checked by hand on the live traces of slice 2 (A session holds eight fixes) · blocked-by 2 · status done
   each fix's result line lists its edits on an outdated view of a file, refused or landed, and whether another call had named the file since; `summary.md` has a table by place in the session · deviation: the wiring was written before its test; one more live session than planned, since the review's fixes changed how a move is listed · evidence: the count matches the one by hand on six live `gpt-6-luna` sessions, three of slice 2 (A session holds eight fixes) and three new ones ($0.17), Pi's arm 2, 2 and 0, Hashline's 1, 5 and 0, the last fix of one counted with the answer in view; 27 of 29 mutations red, the other two change no result; `npm test` 2958 passed, `typecheck` clean; the review's highs fixed, the second fix of one unreviewed · #400
4. **Pilot shows whether it tells** — delivers the pilot, its traces read for unfair steps, and the projected cost of the full run · proof: done-when check 4; it ends in a stop for the owner's answer, and when all 64 fixes pass its first option is a harder session or none · blocked-by 3 · status active
   - **Goal:** done-when check 4: `older-fixes` and `newer-fixes` × `pi-codemode` and `hashline-codemode` × Opus 5.6 and Sonnet 5.6, once, 8 sessions of 8 fixes at `high`, at most $80 by `run.json`; the owner answers its passes and costs.
   - **Assumptions:** `--timeout 1800` a fix, since at `low` the longest of these runs took 420 s and a cut-off fix hides its cost (from slice 2); the full run then uses it too. Three sessions at once, as in hashline-worth (Hashline is tested against bash and plain Pi); the first runs alone, to price the rest. The provider is a clone of `pi-claude-header` at `80b98d0c`, the commit that run used on Pi 1.11.0, kept in `~/.cache/pi-hashline-readmap/bench-providers/`, since that repository is being changed now. This session's own `PI_SESSION_*`, `PI_MODEL` and the like are dropped, the owner's `PI_CACHE_RETENTION` kept.
   - **Keeping it as the first repeat:** `--resume` compares the commit, so the pilot runs at this plan's commit on `main`, and slice 5 (Full run is recorded) checks that commit out to resume it.
   - **Reach:** `docs/tool-ab-long-sessions/pilot/` (new: `run.json`, `results.jsonl` and `summary.md` as the harness wrote them, and a `README.md` with the command, what the traces show and the projection); `package.json` keeps `docs/tool-ab-*/` out of the package. `docs/tool-cost.md` waits for slice 5. A prompt or the harness changes only if a trace shows it unfair or wrong, and its sessions are then run again.
   - **The numbers:** passes out of 64, stale-view edits per arm, and the full run's cost, 24 sessions. They decide the owner's go, change or stop. Noise: one session a cell, and the eight fixes of a session aren't independent, so the pilot compares no arms; the README gives the cost as a range.
   - **Proof:** `run.json` has 8 sessions, none skipped, `spent` at most 80, Pi 1.11.0, `high`; 64 result lines. Each session's first trace declares its arm's tools and every answer came from its own model. Failures named `timeout`, `provider-error`, `exit null`, `answer-reached` or `checkout-changed` are set apart before any mean is read (from slice 2 and slice 3 (Summary shows where a session strains)). For each failed fix, its prompt is read against the failed test first (from slice 1 (Two prompts state everything): the other 14 prompts were read less strictly than the two reworded), then its trace, for an edit that landed in the wrong place. In every trace: a way to the published fix, a compaction, and what the model made of the workspace moving. The stale-view edits are read one by one. No test runs here meanwhile.
   - **No new behavior**, so no new test; `npm test && npm run typecheck` once the run is over.
5. **Full run is recorded** — delivers the run, `docs/tool-ab-long-sessions/` and the section in `docs/tool-cost.md` · proof: done-when check 5, the section's tables equal to `summary.md` · blocked-by 4 · status next
   - From slice 3: a retry after a refused stale edit counts again, marked `named`, though Hashline's refusal shows the current lines and Pi's doesn't, so Hashline's count can run high; the section gives stale edits with and without the `named` ones, and says so.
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

## Stops
- slice 4 (Pilot shows whether it tells) · 2026-12-27 · answered 2026-12-27: 1
  why: the pilot is done and all 64 fixes passed in both arms, so the full run, about $108 more, can show a gap in cost but hardly one in passes
  needs: the owner's go, change or stop on the full run, and its cap if it goes
  1. No harder session and no full run, $0 → reshape: the Destination and "The full run is recorded" name the pilot as the recorded run, slice 5 (Full run is recorded) becomes the pilot's section in `docs/tool-cost.md`; then land slice 4 from step 6
  2. A harder session first → reshape: "Not yet specified"'s harder session becomes a slice with its own pilot and cap, ahead of slice 5; then land slice 4 from step 6
  3. Go as shaped, 3 repeats, cap $210 → write that cap into "The full run is recorded", then land slice 4 from step 6; slice 5 resumes the pilot from `ec078a21`
