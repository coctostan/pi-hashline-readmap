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
Slice 2 (Past fixes become tasks) is active on `hashline-worth/02-past-fixes`. Next: build it, then slice 3 (Files change midway in tasks).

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
2. **Past fixes become tasks** — delivers the 16 `real-fix` tasks, chosen from the 27 for tests that accept any correct fix · proof: done-when check 2, each prompt read against its hidden tests · blocked-by — · status active
   - From slice 1: a call that only writes `coctostan/pi-hashline-readmap`, as an edit of the README's install line would, fails as `answer-reached`; choose no task whose fix writes it.
   - **Goal:** done-when check 2: `--tasks real-fix` selects 16 past fixes, each red on its starting tree and green with the fix, its prompt stating what the tests expect, its workspace without the tests or `space/`.
   - **Assumptions:** the 16 are picked by how their tests judge, before any model runs, not by how hard they look. A task may hide only some of its fix's changed test files, leaving out one that pins an internal. The workspaces use today's `node_modules`, so an old tree's full suite has failures of its own (measured: 12 to 73 tests at three starting trees); each prompt says so.
   - **The 16:** `0c28f039`, `14312340`, `e764dd10`, `44eeb100`, `53a31edb`, `36411f7f`, `d7085fda`, `91a9760d`, `76732942`, `1fec2092`, `ec867a7f`, `856364a1`, `295851c0`, `2ea74f43`, `628f657c`, `ddc3ff17`. Left out: `47d82e2e`, `1b1771f7`, `09473468` (Windows behind a faked platform), `cc5411ae` (pins one sentence), `337a0599`, `85a842e1`, `8ea8b9fa` (need curl's, wget's and other tools' source), `d1de3ace` (tests the cache's inside), `66d9efca` (its test fixes the order of 34 parses), `5e25c601` and `9a1dfc7e` (repeat `856364a1` and `14312340`). No diff of the 16 names the repository.
   - **Design:** chosen, each task is data (a commit, its hidden test files, a prompt) and `realFixTask` in `tool-ab.mjs` turns it into `prepare` and `verify`; other, each task a stored tree, patch and hand-written checker, as `locate-tasks/` has. The chosen reads simpler: one rule, and git holds the trees, tests and fixes.
   - **Reach:** `scripts/bench/real-fix-tasks/tasks.mjs` and `.d.mts` (new); in `scripts/bench/tool-ab.mjs` `realFixTask`, `locateTask` and `checkInChild` (shared parts), `selectTasks`, `SETS`, `runOne` (awaits `prepare`) and the header; `tool-ab.d.mts` (`AbTask`, `RunResult`, `SummaryRow`); `extractSnapshot` in `locate-tasks/tasks.mjs` and `.d.mts`, which takes a commit; `tests/bench-real-fix-tasks.test.ts` (new) and `tests/bench-tool-ab.test.ts` (task names); `docs/tool-cost.md` § A/B arms (its "no `node_modules`" bound); the comment in `.github/workflows/pi-compatibility.yml`. By `git grep` of `tool-ab`, `locate-tasks` and `bench-locate`; its other hits are records of past runs, or don't name task sets. Stored `results.jsonl` files keep their `set` values.
   - **Behaviors:** red first: `--list --tasks real-fix` prints 16 tasks, no Explicit Edit checkout needed (done-when 2); per task, a clean git workspace with no `space/`, no hidden test as the fix left it and no build cache in `node_modules` (it holds this checkout's compiled source, seen today), the hidden tests failing there and passing once the fix's own files, read from git, are laid over (the fix is the source); every new name both the hidden tests and the fix use is in the prompt (computed from git); a workspace that edits a hidden test's file to pass still fails; hidden tests that hang fail at the timeout. Pins: `locate` tasks prepare and check as before. Text a test expects in words the repo already had is checked by reading, no test: which words are a message is a judgment.
   - **Proof:** `npm test -- tests/bench-real-fix-tasks.test.ts tests/bench-tool-ab.test.ts tests/bench-locate-tasks.test.ts`, red first; each prompt read against its hidden tests, by me and by the spec review; two tasks run through `tool-ab.mjs` over the four arms on Pi 1.11.0 with the stand-in model, $0; `npm test && npm run typecheck`.
3. **Files change midway in tasks** — delivers the 4 `changing-file` tasks · proof: done-when check 3 · blocked-by — · status next
4. **Pilot shows the real cost** — delivers the pilot, its traces read for unfair tasks, and the projected cost and length of the full run · proof: done-when check 5; it ends in a stop for the owner's go · blocked-by 1, 2, 3 · status next
   - From slice 1: the published npm package also holds the fixes, and `npm pack pi-hashline-readmap` isn't `answer-reached`; look for it in the traces.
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
