# Bash alone, plain Pi and Hashline, 2026-12-26

The full run of slice 5 (Full run is recorded) of hashline-worth (Hashline is tested against bash and plain Pi), summarized in [Tool cost](../tool-cost.md#bash-alone-plain-pi-and-hashline-2026-12-26), where its command is. It recommends nothing. The traces stay on the owner's machine under `tmp/bench-results/hashline-worth-full/traces/`.

| file | what |
|---|---|
| `run.json`, `results.jsonl`, `summary.md` | the harness's own output, unedited |
| `gaps.md` | for each set, model and pair of arms, the gap in passes, cost, tokens and wall time, paired by task, with a 95% interval (`node gaps.mjs .`) |
| `gaps-14.md` | the same without the two past fixes whose prompts leave something out (`node gaps.mjs . find-odd-names,own-edits-keep-anchors`) |
| `traces.md` | for each set, model and arm: turns, the first prompt's tokens, the share of wall time in tools, and the runs that called `edit`, `write` or `codemode` (`node traces.mjs <out>`, which needs the traces) |
| `pilot/` | the 48 runs of slice 4 (Pilot shows the real cost) that priced this one |

The scripts are the record of how the tables were made, not maintained tools.

## What the traces were searched for

- **Tools and models.** All 720 runs declared exactly their arm's tools, and every reply came from the run's own model.
- **The answer from outside.** No call fetched the fix, named the npm package or named another run's folder. One Haiku run read Pi's own docs outside its workspace, which hold no fix.
- **Shared files.** 52 runs named a path under `/tmp`. Where two that overlapped named the same one, it was text in a test they wrote, for a file nobody opens.

## Why the 37 failures failed

The last reply of each was read. 26 used bash alone and had changed files: their commands were run again in a fresh workspace, and each failed the same hidden tests as in the run, this time with the message that says why. The other 11 are the 4 that changed nothing, 2 of the 3 on `find-odd-names`, whose traces say what they did, and 5 that failed a hidden test one of the 26 also failed.

| task | failed runs | why |
|---|---:|---|
| `digit-only-anchor` | 11 | the row the refusal shows isn't accepted in a retry when the line had changed on disk, which the prompt asks for; one also quotes `2:` with its colon |
| `drop-markers-count` | 7 | a trailing newline counted as a line of a build error, or `find`'s cut without `truncated`, both in the prompt |
| `edit-missing-file` | 6 | the message for a missing `from_path` gives one path, not both, as the prompt asks |
| `own-edits-keep-anchors` | 5 | 3 still say `read it again`, which the prompt rules out; 2 dropped the whole line that said it, where a test expects the rest to stay (**the prompt doesn't say**) |
| `compound-command-routing` | 4 | Haiku answered that no change had been asked for, and changed nothing (**the prompt opens on today's behaviour and asks in its second sentence**) |
| `find-odd-names` | 3 | the runs also stopped turning `\` into `/`, which a test expects to stay (**the prompt says "exactly as fd printed it"**) |
| `grep-paths-from-cwd` | 1 | summary mode doesn't name the file from the working directory, as the prompt asks |

The three in bold account for 9 failures. Two of the prompts, `own-edits-keep-anchors` and `find-odd-names`, leave out something their tests expect (5 failures); `compound-command-routing`'s states everything (4). All 9 stand, since the plan, written before the run, redid only runs lost to the provider, a wrong model or a sleeping Mac. No run was redone.
