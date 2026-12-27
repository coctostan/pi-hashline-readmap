# Tool arms A/B — anthropic-cc/claude-opus-5-6, anthropic-cc/claude-sonnet-5-6

Pi 1.11.0 on 2026-12-27; arms pi-codemode, hashline-codemode; 1 repeat(s); spent $53.9801 of $80.
Each cell is the mean per run; Δ is the spread, the largest minus the smallest per-repeat mean. Wall time runs from Pi's launch to its exit. In `long-session` a run is one fix, and its wall time runs from its prompt to the end of its answer. Errors include rejected calls; calls before touch counts runs that edited.

| Set | Model | Arm | Pass | Rate | Input tokens | Output tokens | Cost | Wall s | Tool calls | Errors | Rejected | Redundant | Wrong tool | Calls before touch |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| long-session | anthropic-cc/claude-opus-5-6 | pi-codemode | 16/16 | 100.0% | 1569793 | 13557 | $1.0174 | 237.3 | 8.4 | 0.13 | 0.00 | 0.00 | 6.13 | 2.0 |
| long-session | anthropic-cc/claude-opus-5-6 | hashline-codemode | 16/16 | 100.0% | 1927487 | 14318 | $1.1739 | 256.6 | 41.3 | 0.13 | 0.00 | 0.00 | 4.69 | 0.3 |
| long-session | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 16/16 | 100.0% | 2068929 | 16807 | $0.5823 | 273.1 | 9.1 | 0.25 | 0.00 | 0.00 | 6.06 | 4.5 |
| long-session | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 16/16 | 100.0% | 2336784 | 15290 | $0.6001 | 232.2 | 35.9 | 0.44 | 0.00 | 0.00 | 1.38 | 0.4 |

## Edit failures

Calls of the `edit` tool, Pi's or Hashline's, and those refused by why: a stale or unknown anchor, old text not found or not unique, rejected arguments, or any other error. Calls per landed edit counts runs with one that landed; reads before edit, the `read` calls of a file before its first edit, averaged over the run's edited files, runs with an `edit` call.

| Set | Model | Arm | Edit calls | Anchor | Text | Arguments | Other | Calls per landed edit | Reads before edit |
|---|---|---|---|---|---|---|---|---|---|
| long-session | anthropic-cc/claude-opus-5-6 | pi-codemode | 0.3 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 0.0 |
| long-session | anthropic-cc/claude-opus-5-6 | hashline-codemode | 16.1 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 1.4 |
| long-session | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 0.4 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 0.0 |
| long-session | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 7.2 | 0.00 | 0.06 | 0.06 | 0.00 | 1.0 | 1.1 |

## By place in the session

Long sessions by a fix's place, both sessions together, each cell the mean per fix. Prompt tokens are the size of the fix's first model request. A stale-view edit is an `edit` call of a file that a move between fixes changed after the session last read, edited or wrote it with those tools; stale refused are those refused, and stale named those whose file another call, such as a grep or bash, had named since the move, so the model may have seen it as it now is.

| Model | Arm | Place | Pass | Cost | Prompt tokens | Read calls | Edit calls | Refused edits | Stale-view edits | Stale refused | Stale named |
|---|---|---|---|---|---|---|---|---|---|---|---|
| anthropic-cc/claude-opus-5-6 | pi-codemode | all | 16/16 | $1.0174 | 242847 | 0.3 | 0.3 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | pi-codemode | 1 | 2/2 | $1.7637 | 3474 | 2.0 | 2.5 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | pi-codemode | 2 | 2/2 | $0.8080 | 134073 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | pi-codemode | 3 | 2/2 | $0.7528 | 180198 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | pi-codemode | 4 | 2/2 | $1.0535 | 222294 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | pi-codemode | 5 | 2/2 | $1.0689 | 273413 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | pi-codemode | 6 | 2/2 | $1.1976 | 324140 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | pi-codemode | 7 | 2/2 | $0.9089 | 381618 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | pi-codemode | 8 | 2/2 | $0.5858 | 423570 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | hashline-codemode | all | 16/16 | $1.1739 | 287727 | 13.0 | 16.1 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | hashline-codemode | 1 | 2/2 | $2.0666 | 7259 | 33.0 | 30.5 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | hashline-codemode | 2 | 2/2 | $0.9190 | 166648 | 7.0 | 14.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | hashline-codemode | 3 | 2/2 | $0.7320 | 222406 | 10.0 | 7.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | hashline-codemode | 4 | 2/2 | $1.1531 | 265192 | 14.0 | 20.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | hashline-codemode | 5 | 2/2 | $1.4211 | 319597 | 12.5 | 14.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | hashline-codemode | 6 | 2/2 | $1.2484 | 388195 | 11.0 | 24.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | hashline-codemode | 7 | 2/2 | $1.0160 | 442270 | 11.0 | 13.5 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-opus-5-6 | hashline-codemode | 8 | 2/2 | $0.8352 | 490250 | 5.5 | 5.5 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | pi-codemode | all | 16/16 | $0.5823 | 229305 | 0.0 | 0.4 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | pi-codemode | 1 | 2/2 | $0.7986 | 3477 | 0.0 | 3.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | pi-codemode | 2 | 2/2 | $0.3812 | 123815 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | pi-codemode | 3 | 2/2 | $0.4796 | 160722 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | pi-codemode | 4 | 2/2 | $0.6750 | 207547 | 0.0 | 0.5 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | pi-codemode | 5 | 2/2 | $0.6955 | 257727 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | pi-codemode | 6 | 2/2 | $0.5707 | 313846 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | pi-codemode | 7 | 2/2 | $0.6277 | 364058 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | pi-codemode | 8 | 2/2 | $0.4303 | 403249 | 0.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | hashline-codemode | all | 16/16 | $0.6001 | 231716 | 9.7 | 7.2 | 0.13 | 0.44 | 0.06 | 0.31 |
| anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 1 | 2/2 | $0.6492 | 7263 | 16.0 | 9.5 | 0.50 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 2 | 2/2 | $0.4901 | 113751 | 7.5 | 4.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 3 | 2/2 | $0.4389 | 160743 | 6.5 | 4.0 | 0.00 | 1.00 | 0.00 | 1.00 |
| anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 4 | 2/2 | $0.6340 | 202533 | 6.5 | 7.5 | 0.00 | 0.50 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 5 | 2/2 | $0.8638 | 254425 | 15.5 | 11.5 | 0.00 | 0.50 | 0.00 | 0.00 |
| anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 6 | 2/2 | $0.6579 | 325174 | 11.0 | 9.0 | 0.50 | 0.50 | 0.50 | 0.50 |
| anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 7 | 2/2 | $0.6215 | 374553 | 9.5 | 8.0 | 0.00 | 0.50 | 0.00 | 0.50 |
| anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 8 | 2/2 | $0.4454 | 415289 | 5.0 | 4.0 | 0.00 | 0.50 | 0.00 | 0.50 |

## Passes per task

| Set | Model | Task | pi-codemode | hashline-codemode |
|---|---|---|---|---|
| long-session | anthropic-cc/claude-opus-5-6 | bash-change-expires-anchors | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | classifier-follows-cd | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | compound-command-routing | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | digit-only-anchor | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | drop-markers-count | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | edit-missing-file | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | empty-insert-blank-line | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | find-odd-names | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | full-output-from-metadata | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | grep-paths-from-cwd | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | hint-pipeline-heads | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | markdown-sections | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | notice-every-compaction | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | outside-paths-absolute | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | own-edits-keep-anchors | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-opus-5-6 | word-diff-untouched | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | bash-change-expires-anchors | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | classifier-follows-cd | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | compound-command-routing | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | digit-only-anchor | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | drop-markers-count | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | edit-missing-file | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | empty-insert-blank-line | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | find-odd-names | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | full-output-from-metadata | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | grep-paths-from-cwd | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | hint-pipeline-heads | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | markdown-sections | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | notice-every-compaction | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | outside-paths-absolute | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | own-edits-keep-anchors | 1/1 | 1/1 |
| long-session | anthropic-cc/claude-sonnet-5-6 | word-diff-untouched | 1/1 | 1/1 |

## Failed runs (0)

