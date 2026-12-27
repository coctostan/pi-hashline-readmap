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
Slice 1 (Two prompts state everything) is active on `long-sessions/01-two-prompts-state-everything`: two prompts and two lines of `docs/tool-cost.md`. Next: build it, then slice 2 (A session holds eight fixes).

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
1. **Two prompts state everything** — delivers the reworded `find-odd-names` and `own-edits-keep-anchors` prompts, `docs/tool-cost.md` saying that its recorded run used the old ones · proof: done-when check 3 · blocked-by — · status active
   - **Goal:** done-when check 3: a correct fix written from either prompt alone passes that fix's hidden tests.
   - **Assumptions:** only the two prompts change, not the hidden tests, the other 14 prompts or the shared last lines. Each says what stays in plain words, without naming a test or how the fix was made. The record in `docs/tool-ab-hashline-worth/` stays as it is, since it describes the prompts its run used.
   - **Read against the tests, 2026-12-27:** `tests/find-regex.test.ts` at `0c28f039` also expects, unsaid: `\` read as `/`, the leading `./` and a folder's last `/` dropped, a name outside the folder left out while one that begins with two dots stays, and an fd that fails or is killed reported as an error. "Exactly as fd printed it" contradicts the first two. `tests/edit-scenarios.test.ts` at `ddc3ff17` expects the moved-lines note to still say `out of source.ts`; `tests/repro-144-stale-read-edit-guard.test.ts` there expects nothing unsaid.
   - **Reach:** `scripts/bench/real-fix-tasks/tasks.mjs`, the two `prompt`s; `docs/tool-cost.md` § A/B arms' bound ("two of them leave out something") and § Without the two prompts that leave something out. By `git grep` of both task ids, `read it again`, `exactly as fd printed` and `leave out`; left out: `docs/tool-ab-hashline-worth/` and `space/arcs/hashline-worth.md`, records of the run, `docs/tool-cost.md:498`, which tells why past runs failed, and tests that name no prompt text.
   - **No new test:** whether a sentence says enough is a reading, and a test that a prompt holds a phrase would restate it. The check is the read, by me and by the spec review, and a live run. Pin: `tests/bench-real-fix-tasks.test.ts`, green before and after.
   - **Proof:** `npm test -- tests/bench-real-fix-tasks.test.ts`; both prompts read against their tests, dated; the two tasks live on Haiku 5.5, which made 7 of the 8 recorded failures on them, in `pi-codemode` and `hashline-codemode`, 3 repeats, `low` thinking, at most $0.50; `npm test && npm run typecheck`.
   - **The number:** the live run's failures decide whether a prompt is reworded again: yes if one fails a hidden test on something its prompt doesn't say, no if the prompt says it. Its passes decide nothing: 3 runs a cell can't tell the new prompts from the old.
2. **A session holds eight fixes** — delivers the `long-session` set, the runner, the move between fixes and a result line per fix with its place, pass, cost, tokens and prompt size · proof: done-when check 1, red first; a live two-fix session in each arm on `gpt-6-luna` · blocked-by 1 · status next
3. **Summary shows where a session strains** — delivers the reads, refused edits and stale-view edits of each fix, and `summary.md`'s table by place in the session · proof: done-when check 2, red first, the stale-view count checked by hand on the live traces of slice 2 (A session holds eight fixes) · blocked-by 2 · status next
4. **Pilot shows whether it tells** — delivers the pilot, its traces read for unfair steps, and the projected cost of the full run · proof: done-when check 4; it ends in a stop for the owner's answer, and when all 64 fixes pass its first option is a harder session or none · blocked-by 3 · status next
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
