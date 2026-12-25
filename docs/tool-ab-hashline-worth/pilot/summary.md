# Tool arms A/B — anthropic-cc/claude-opus-5-6, anthropic-cc/claude-sonnet-5-6, anthropic-cc/claude-haiku-5-5

Pi 1.11.0 on 2026-12-25; arms bash-only, scripting, pi-codemode, hashline-codemode; 1 repeat(s); spent $11.3525 of $20.
Each cell is the mean per run; Δ is the spread, the largest minus the smallest per-repeat mean. Wall time runs from Pi's launch to its exit. Errors include rejected calls; calls before touch counts runs that edited.

| Set | Model | Arm | Pass | Rate | Input tokens | Output tokens | Cost | Wall s | Tool calls | Errors | Rejected | Redundant | Wrong tool | Calls before touch |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| real-fix | anthropic-cc/claude-opus-5-6 | bash-only | 2/2 | 100.0% | 242550 | 12977 | $0.8515 | 177.3 | 6.5 | 0.00 | 0.00 | 0.00 | 0.00 | - |
| real-fix | anthropic-cc/claude-opus-5-6 | scripting | 2/2 | 100.0% | 249661 | 13617 | $0.8694 | 177.5 | 7.0 | 0.00 | 0.00 | 0.00 | 0.00 | - |
| real-fix | anthropic-cc/claude-opus-5-6 | pi-codemode | 2/2 | 100.0% | 269143 | 12262 | $0.9555 | 183.9 | 11.5 | 0.00 | 0.00 | 0.00 | 4.50 | 2.0 |
| real-fix | anthropic-cc/claude-opus-5-6 | hashline-codemode | 2/2 | 100.0% | 435443 | 14782 | $1.0643 | 201.4 | 37.0 | 0.50 | 0.00 | 0.00 | 3.00 | 2.0 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | bash-only | 2/2 | 100.0% | 290505 | 9520 | $0.3656 | 165.9 | 7.0 | 0.00 | 0.00 | 0.00 | 0.00 | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | scripting | 2/2 | 100.0% | 169143 | 9687 | $0.3389 | 101.0 | 6.0 | 0.50 | 0.00 | 0.00 | 0.00 | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 2/2 | 100.0% | 245413 | 9759 | $0.3790 | 173.5 | 7.0 | 0.00 | 0.00 | 0.00 | 5.00 | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 2/2 | 100.0% | 295375 | 10849 | $0.4169 | 176.8 | 25.5 | 0.00 | 0.00 | 0.00 | 1.00 | 2.5 |
| real-fix | anthropic-cc/claude-haiku-5-5 | bash-only | 1/2 | 50.0% | 338624 | 11877 | $0.0158 | 214.0 | 11.5 | 0.00 | 0.00 | 0.00 | 0.00 | - |
| real-fix | anthropic-cc/claude-haiku-5-5 | scripting | 1/2 | 50.0% | 349732 | 11193 | $0.0154 | 92.5 | 13.0 | 0.50 | 0.00 | 0.00 | 0.00 | - |
| real-fix | anthropic-cc/claude-haiku-5-5 | pi-codemode | 1/2 | 50.0% | 261998 | 10705 | $0.0142 | 70.4 | 10.5 | 0.00 | 0.00 | 0.00 | 5.00 | 1.0 |
| real-fix | anthropic-cc/claude-haiku-5-5 | hashline-codemode | 1/2 | 50.0% | 1000334 | 16480 | $0.0277 | 181.7 | 20.0 | 1.50 | 0.00 | 0.00 | 3.50 | 0.5 |
| changing-file | anthropic-cc/claude-opus-5-6 | bash-only | 2/2 | 100.0% | 9696 | 684 | $0.0527 | 7.7 | 2.0 | 0.00 | 0.00 | 0.00 | 0.00 | - |
| changing-file | anthropic-cc/claude-opus-5-6 | scripting | 2/2 | 100.0% | 11391 | 691 | $0.0481 | 7.8 | 2.0 | 0.00 | 0.00 | 0.00 | 0.00 | - |
| changing-file | anthropic-cc/claude-opus-5-6 | pi-codemode | 2/2 | 100.0% | 14705 | 750 | $0.0516 | 8.5 | 2.0 | 0.00 | 0.00 | 0.00 | 1.50 | - |
| changing-file | anthropic-cc/claude-opus-5-6 | hashline-codemode | 2/2 | 100.0% | 45436 | 1359 | $0.0923 | 14.9 | 8.5 | 0.00 | 0.00 | 0.50 | 0.00 | 0.0 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | bash-only | 2/2 | 100.0% | 10423 | 708 | $0.0235 | 6.5 | 2.5 | 0.00 | 0.00 | 0.00 | 0.00 | - |
| changing-file | anthropic-cc/claude-sonnet-5-6 | scripting | 2/2 | 100.0% | 12900 | 640 | $0.0213 | 6.1 | 2.5 | 0.00 | 0.00 | 0.00 | 0.00 | - |
| changing-file | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 2/2 | 100.0% | 20433 | 734 | $0.0254 | 7.7 | 4.0 | 0.00 | 0.00 | 0.00 | 1.00 | 0.0 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 2/2 | 100.0% | 53396 | 958 | $0.0391 | 12.7 | 5.0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.0 |
| changing-file | anthropic-cc/claude-haiku-5-5 | bash-only | 2/2 | 100.0% | 17665 | 1385 | $0.0018 | 9.2 | 4.5 | 0.50 | 0.00 | 0.00 | 0.00 | - |
| changing-file | anthropic-cc/claude-haiku-5-5 | scripting | 2/2 | 100.0% | 13368 | 1069 | $0.0014 | 7.0 | 2.5 | 0.00 | 0.00 | 0.00 | 0.00 | - |
| changing-file | anthropic-cc/claude-haiku-5-5 | pi-codemode | 2/2 | 100.0% | 26709 | 1011 | $0.0017 | 7.5 | 5.0 | 0.00 | 0.00 | 0.00 | 0.00 | 0.0 |
| changing-file | anthropic-cc/claude-haiku-5-5 | hashline-codemode | 2/2 | 100.0% | 88071 | 1870 | $0.0031 | 13.0 | 7.5 | 0.00 | 0.00 | 0.00 | 0.00 | 0.0 |

## Edit failures

Calls of the `edit` tool, Pi's or Hashline's, and those refused by why: a stale or unknown anchor, old text not found or not unique, rejected arguments, or any other error. Calls per landed edit counts runs with one that landed; reads before edit, the `read` calls of a file before its first edit, averaged over the run's edited files, runs with an `edit` call.

| Set | Model | Arm | Edit calls | Anchor | Text | Arguments | Other | Calls per landed edit | Reads before edit |
|---|---|---|---|---|---|---|---|---|---|
| real-fix | anthropic-cc/claude-opus-5-6 | bash-only | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| real-fix | anthropic-cc/claude-opus-5-6 | scripting | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| real-fix | anthropic-cc/claude-opus-5-6 | pi-codemode | 3.5 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 0.0 |
| real-fix | anthropic-cc/claude-opus-5-6 | hashline-codemode | 12.0 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 1.0 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | bash-only | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | scripting | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 6.0 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 2.0 |
| real-fix | anthropic-cc/claude-haiku-5-5 | bash-only | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| real-fix | anthropic-cc/claude-haiku-5-5 | scripting | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| real-fix | anthropic-cc/claude-haiku-5-5 | pi-codemode | 2.5 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 0.0 |
| real-fix | anthropic-cc/claude-haiku-5-5 | hashline-codemode | 4.5 | 0.00 | 0.00 | 0.50 | 0.00 | 1.3 | 1.8 |
| changing-file | anthropic-cc/claude-opus-5-6 | bash-only | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| changing-file | anthropic-cc/claude-opus-5-6 | scripting | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| changing-file | anthropic-cc/claude-opus-5-6 | pi-codemode | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| changing-file | anthropic-cc/claude-opus-5-6 | hashline-codemode | 2.0 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 1.0 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | bash-only | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| changing-file | anthropic-cc/claude-sonnet-5-6 | scripting | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| changing-file | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 2.0 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 0.0 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 2.0 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 1.0 |
| changing-file | anthropic-cc/claude-haiku-5-5 | bash-only | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| changing-file | anthropic-cc/claude-haiku-5-5 | scripting | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 | - | - |
| changing-file | anthropic-cc/claude-haiku-5-5 | pi-codemode | 2.0 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 1.0 |
| changing-file | anthropic-cc/claude-haiku-5-5 | hashline-codemode | 2.5 | 0.00 | 0.00 | 0.00 | 0.00 | 1.0 | 1.0 |

## Passes per task

| Set | Model | Task | bash-only | scripting | pi-codemode | hashline-codemode |
|---|---|---|---|---|---|---|
| real-fix | anthropic-cc/claude-opus-5-6 | digit-only-anchor | 1/1 | 1/1 | 1/1 | 1/1 |
| real-fix | anthropic-cc/claude-opus-5-6 | hint-pipeline-heads | 1/1 | 1/1 | 1/1 | 1/1 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | digit-only-anchor | 1/1 | 1/1 | 1/1 | 1/1 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | hint-pipeline-heads | 1/1 | 1/1 | 1/1 | 1/1 |
| real-fix | anthropic-cc/claude-haiku-5-5 | digit-only-anchor | 0/1 | 0/1 | 0/1 | 0/1 |
| real-fix | anthropic-cc/claude-haiku-5-5 | hint-pipeline-heads | 1/1 | 1/1 | 1/1 | 1/1 |
| changing-file | anthropic-cc/claude-opus-5-6 | format-regions | 1/1 | 1/1 | 1/1 | 1/1 |
| changing-file | anthropic-cc/claude-opus-5-6 | number-errors | 1/1 | 1/1 | 1/1 | 1/1 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | format-regions | 1/1 | 1/1 | 1/1 | 1/1 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | number-errors | 1/1 | 1/1 | 1/1 | 1/1 |
| changing-file | anthropic-cc/claude-haiku-5-5 | format-regions | 1/1 | 1/1 | 1/1 | 1/1 |
| changing-file | anthropic-cc/claude-haiku-5-5 | number-errors | 1/1 | 1/1 | 1/1 | 1/1 |

## Failed runs (4)

- real-fix anthropic-cc/claude-haiku-5-5 scripting `digit-only-anchor#1`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `digit-only-anchor#1`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 hashline-codemode `digit-only-anchor#1`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 bash-only `digit-only-anchor#1`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
