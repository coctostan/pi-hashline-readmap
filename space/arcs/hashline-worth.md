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
Slice 1 (Four setups run) is active on `hashline-worth/01-four-setups-run`: build, then its proof on Pi 1.11.0 with a stand-in model.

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
1. **Four setups run** — delivers the four arms, the `answer-reached` failure, the provider extensions' commits in `run.json`, and wall time, output tokens and passes per task in `summary.md` · proof: done-when checks 1 and 4, red first; the four arms launched on Pi 1.11.0 with a local stand-in model, no paid call · blocked-by — · status active
   - **Goal:** done-when checks 1 and 4: `tool-ab.mjs` runs the four setups with exactly their tools, fails a run whose calls name where the fixes can be read, and records what each provider extension was.
   - **Assumptions:** a tool call's arguments are those of its `tool_execution_start` event, which Pi 1.11.0 also emits for a call a `codemode` script makes, its path already joined (measured in a scratch run). A call names this checkout by its path or by its path after the home folder, so `~/` and `$HOME/` count; it names the repository by `coctostan/pi-hashline-readmap`; case is ignored. `answer-reached` outranks every other failure. `--exclude-tools read,edit,write` also keeps the three from `codemode` scripts (measured: `tools.edit does not exist`).
   - **Added to the entry:** edits a `codemode` script makes count as edit calls and refusals. `scoreRun` reads only the model's own calls today, so check 6's refused edits would read too low in three of the four arms.
   - **Reach** (`git grep` for `ARMS`, `providerExtensions`, `summarizeRuns`, `eight arms`, `all eight`): `scripts/bench/tool-ab.mjs` (`ARMS`, `scoreRun`, `METRICS`, `COLUMNS`, `formatSummary`, `runOne`, `main`'s `treatment`, the header), `tool-ab.d.mts`, `confusion.mjs` and `confusion.d.mts` (`scoreSession`), `tests/bench-tool-ab.test.ts`, a stand-in model in `tests/fixtures/bench/`, `docs/tool-cost.md` § A/B arms. Not reached: `explicit-edit.mjs`, whose `run.json` is its own; the kept runs under `docs/tool-ab-*/`, records.
   - **Behaviors,** each seen red first unless a pin: the four arms' declared tools on the real locked Pi (check 1's lists); `-e builtin:codemode` launched for the three that name it (Pi's `docs/cli.md`); the eight older arms launch as before (pin); `answer-reached` for the checkout by absolute, `~/` and `$HOME/` path, for the repository by URL and `gh --repo`, and from a script's call, and not for a path that only a result shows, a longer name, or the bench-host cache (check 4's words); each provider extension's path, commit and uncommitted changes in `run.json`, the commit null for one git doesn't track (`git rev-parse HEAD`); a resume refused when one changed; a script's refused edits by class (the recorded trace's error texts and codes); wall time, output tokens and passes per task in `summary.md` (hand-worked numbers).
   - **Proof:** `npm test -- tests/bench-tool-ab.test.ts`, then `tool-ab.mjs` itself over the four arms with the stand-in on Pi 1.11.0 from the bench-host cache, its traces, `run.json` and `summary.md` read; `npm test && npm run typecheck`.
2. **Past fixes become tasks** — delivers the 16 `real-fix` tasks, chosen from the 27 for tests that accept any correct fix · proof: done-when check 2, each prompt read against its hidden tests · blocked-by — · status next
3. **Files change midway in tasks** — delivers the 4 `changing-file` tasks · proof: done-when check 3 · blocked-by — · status next
4. **Pilot shows the real cost** — delivers the pilot, its traces read for unfair tasks, and the projected cost and length of the full run · proof: done-when check 5; it ends in a stop for the owner's go · blocked-by 1, 2, 3 · status next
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
