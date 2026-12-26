# Tool arms A/B — anthropic-cc/claude-opus-5-6, anthropic-cc/claude-sonnet-5-6, anthropic-cc/claude-haiku-5-5

Pi 1.11.0 on 2026-12-26; arms bash-only, scripting, pi-codemode, hashline-codemode; 3 repeat(s); spent $209.5078 of $375.
Each cell is the mean per run; Δ is the spread, the largest minus the smallest per-repeat mean. Wall time runs from Pi's launch to its exit. Errors include rejected calls; calls before touch counts runs that edited.

| Set | Model | Arm | Pass | Rate | Input tokens | Output tokens | Cost | Wall s | Tool calls | Errors | Rejected | Redundant | Wrong tool | Calls before touch |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| real-fix | anthropic-cc/claude-opus-5-6 | bash-only | 48/48 | 100.0% Δ0.0 | 237337 Δ54703 | 9328 Δ118 | $0.7231 Δ0.0797 | 155.7 Δ5.0 | 7.2 Δ0.8 | 0.13 Δ0.13 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| real-fix | anthropic-cc/claude-opus-5-6 | scripting | 48/48 | 100.0% Δ0.0 | 242414 Δ12518 | 9044 Δ523 | $0.7188 Δ0.0158 | 166.3 Δ24.1 | 6.8 Δ0.4 | 0.08 Δ0.06 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| real-fix | anthropic-cc/claude-opus-5-6 | pi-codemode | 48/48 | 100.0% Δ0.0 | 267306 Δ28629 | 9703 Δ1134 | $0.7430 Δ0.0654 | 177.7 Δ26.3 | 8.8 Δ3.0 | 0.08 Δ0.06 | 0.00 Δ0.00 | 0.00 Δ0.00 | 5.02 Δ0.88 | 0.2 Δ0.3 |
| real-fix | anthropic-cc/claude-opus-5-6 | hashline-codemode | 48/48 | 100.0% Δ0.0 | 342860 Δ91296 | 11001 Δ998 | $0.8858 Δ0.0812 | 176.1 Δ54.4 | 25.6 Δ1.8 | 0.21 Δ0.25 | 0.00 Δ0.00 | 0.00 Δ0.00 | 4.17 Δ1.13 | 1.3 Δ1.5 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | bash-only | 48/48 | 100.0% Δ0.0 | 237407 Δ14881 | 6463 Δ95 | $0.2982 Δ0.0173 | 97.6 Δ13.5 | 6.3 Δ0.1 | 0.13 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | scripting | 48/48 | 100.0% Δ0.0 | 239090 Δ8307 | 6473 Δ292 | $0.2806 Δ0.0131 | 105.8 Δ22.7 | 6.4 Δ0.3 | 0.08 Δ0.13 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 48/48 | 100.0% Δ0.0 | 211963 Δ12363 | 6146 Δ195 | $0.2678 Δ0.0160 | 93.0 Δ31.2 | 6.1 Δ0.6 | 0.23 Δ0.19 | 0.00 Δ0.00 | 0.00 Δ0.00 | 4.06 Δ0.56 | 0.0 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 47/48 | 97.9% Δ6.3 | 310563 Δ45495 | 7545 Δ787 | $0.3049 Δ0.0159 | 105.4 Δ30.7 | 28.8 Δ3.6 | 0.29 Δ0.50 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.83 Δ0.19 | 0.7 Δ0.1 |
| real-fix | anthropic-cc/claude-haiku-5-5 | bash-only | 42/48 | 87.5% Δ12.5 | 304897 Δ146468 | 10335 Δ2985 | $0.0138 Δ0.0040 | 112.2 Δ38.4 | 11.8 Δ3.1 | 0.46 Δ0.38 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| real-fix | anthropic-cc/claude-haiku-5-5 | scripting | 38/48 | 79.2% Δ6.3 | 286837 Δ62351 | 9372 Δ1070 | $0.0125 Δ0.0014 | 106.4 Δ14.4 | 11.1 Δ2.8 | 0.35 Δ0.19 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| real-fix | anthropic-cc/claude-haiku-5-5 | pi-codemode | 35/48 | 72.9% Δ18.8 | 289899 Δ54350 | 9456 Δ1820 | $0.0126 Δ0.0018 | 96.4 Δ21.4 | 11.6 Δ1.8 | 0.40 Δ0.38 | 0.00 Δ0.00 | 0.00 Δ0.00 | 5.38 Δ1.44 | 1.8 Δ1.0 |
| real-fix | anthropic-cc/claude-haiku-5-5 | hashline-codemode | 41/48 | 85.4% Δ12.5 | 407285 Δ62476 | 9785 Δ732 | $0.0144 Δ0.0015 | 120.5 Δ25.9 | 15.3 Δ1.4 | 1.27 Δ0.50 | 0.06 Δ0.13 | 0.00 Δ0.00 | 5.67 Δ1.19 | 0.9 Δ1.1 |
| changing-file | anthropic-cc/claude-opus-5-6 | bash-only | 12/12 | 100.0% Δ0.0 | 9071 Δ963 | 810 Δ93 | $0.0508 Δ0.0037 | 8.2 Δ0.4 | 2.2 Δ0.3 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| changing-file | anthropic-cc/claude-opus-5-6 | scripting | 12/12 | 100.0% Δ0.0 | 11421 Δ296 | 779 Δ48 | $0.0467 Δ0.0021 | 7.8 Δ0.8 | 2.3 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| changing-file | anthropic-cc/claude-opus-5-6 | pi-codemode | 12/12 | 100.0% Δ0.0 | 14900 Δ1414 | 842 Δ49 | $0.0516 Δ0.0048 | 8.4 Δ0.6 | 2.8 Δ1.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.50 Δ0.50 | 0.0 Δ0.0 |
| changing-file | anthropic-cc/claude-opus-5-6 | hashline-codemode | 12/12 | 100.0% Δ0.0 | 33281 Δ5650 | 1428 Δ156 | $0.0875 Δ0.0079 | 13.2 Δ1.1 | 9.6 Δ0.8 | 0.17 Δ0.50 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.0 Δ0.0 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | bash-only | 12/12 | 100.0% Δ0.0 | 10672 Δ828 | 723 Δ75 | $0.0244 Δ0.0011 | 6.6 Δ0.9 | 2.6 Δ0.3 | 0.08 Δ0.25 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| changing-file | anthropic-cc/claude-sonnet-5-6 | scripting | 12/12 | 100.0% Δ0.0 | 12182 Δ1015 | 743 Δ28 | $0.0223 Δ0.0015 | 6.6 Δ0.4 | 2.4 Δ0.3 | 0.17 Δ0.25 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| changing-file | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 12/12 | 100.0% Δ0.0 | 17551 Δ2625 | 711 Δ62 | $0.0221 Δ0.0012 | 6.6 Δ0.5 | 3.4 Δ0.3 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.17 Δ0.25 | 0.0 Δ0.0 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 12/12 | 100.0% Δ0.0 | 55383 Δ13327 | 1367 Δ169 | $0.0433 Δ0.0052 | 13.8 Δ1.0 | 7.4 Δ0.8 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.0 Δ0.0 |
| changing-file | anthropic-cc/claude-haiku-5-5 | bash-only | 12/12 | 100.0% Δ0.0 | 16185 Δ5181 | 1347 Δ233 | $0.0016 Δ0.0002 | 10.2 Δ1.5 | 4.3 Δ1.3 | 0.33 Δ0.25 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| changing-file | anthropic-cc/claude-haiku-5-5 | scripting | 12/12 | 100.0% Δ0.0 | 19988 Δ4123 | 1373 Δ209 | $0.0017 Δ0.0001 | 10.5 Δ0.9 | 4.3 Δ0.5 | 0.17 Δ0.25 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - |
| changing-file | anthropic-cc/claude-haiku-5-5 | pi-codemode | 12/12 | 100.0% Δ0.0 | 23262 Δ159 | 1067 Δ102 | $0.0015 Δ0.0000 | 9.7 Δ0.9 | 5.1 Δ0.3 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.25 Δ0.00 | 0.0 Δ0.0 |
| changing-file | anthropic-cc/claude-haiku-5-5 | hashline-codemode | 12/12 | 100.0% Δ0.0 | 61257 Δ4492 | 1617 Δ32 | $0.0026 Δ0.0000 | 13.9 Δ0.6 | 6.2 Δ0.3 | 0.25 Δ0.50 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.0 Δ0.0 |

## Edit failures

Calls of the `edit` tool, Pi's or Hashline's, and those refused by why: a stale or unknown anchor, old text not found or not unique, rejected arguments, or any other error. Calls per landed edit counts runs with one that landed; reads before edit, the `read` calls of a file before its first edit, averaged over the run's edited files, runs with an `edit` call.

| Set | Model | Arm | Edit calls | Anchor | Text | Arguments | Other | Calls per landed edit | Reads before edit |
|---|---|---|---|---|---|---|---|---|---|
| real-fix | anthropic-cc/claude-opus-5-6 | bash-only | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| real-fix | anthropic-cc/claude-opus-5-6 | scripting | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| real-fix | anthropic-cc/claude-opus-5-6 | pi-codemode | 1.0 Δ2.1 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.0 Δ0.0 | 0.2 Δ0.9 |
| real-fix | anthropic-cc/claude-opus-5-6 | hashline-codemode | 6.7 Δ0.1 | 0.00 Δ0.00 | 0.04 Δ0.13 | 0.04 Δ0.06 | 0.00 Δ0.00 | 1.0 Δ0.0 | 0.9 Δ0.3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | bash-only | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | scripting | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| real-fix | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 0.1 Δ0.4 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.0 | 0.0 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 7.3 Δ1.3 | 0.00 Δ0.00 | 0.02 Δ0.06 | 0.02 Δ0.06 | 0.02 Δ0.06 | 1.0 Δ0.0 | 1.3 Δ0.1 |
| real-fix | anthropic-cc/claude-haiku-5-5 | bash-only | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| real-fix | anthropic-cc/claude-haiku-5-5 | scripting | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| real-fix | anthropic-cc/claude-haiku-5-5 | pi-codemode | 0.8 Δ0.2 | 0.00 Δ0.00 | 0.02 Δ0.06 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.0 Δ0.0 | 0.1 Δ0.3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | hashline-codemode | 2.7 Δ1.7 | 0.04 Δ0.06 | 0.23 Δ0.25 | 0.17 Δ0.19 | 0.00 Δ0.00 | 1.3 Δ0.3 | 1.8 Δ1.0 |
| changing-file | anthropic-cc/claude-opus-5-6 | bash-only | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| changing-file | anthropic-cc/claude-opus-5-6 | scripting | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| changing-file | anthropic-cc/claude-opus-5-6 | pi-codemode | 0.3 Δ0.5 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.0 Δ0.0 | 0.0 Δ0.0 |
| changing-file | anthropic-cc/claude-opus-5-6 | hashline-codemode | 2.1 Δ0.3 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.0 Δ0.0 | 1.1 Δ0.3 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | bash-only | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| changing-file | anthropic-cc/claude-sonnet-5-6 | scripting | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| changing-file | anthropic-cc/claude-sonnet-5-6 | pi-codemode | 1.1 Δ0.3 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.0 Δ0.0 | 0.0 Δ0.0 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | hashline-codemode | 2.3 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.0 Δ0.0 | 1.0 Δ0.0 |
| changing-file | anthropic-cc/claude-haiku-5-5 | bash-only | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| changing-file | anthropic-cc/claude-haiku-5-5 | scripting | 0.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | - | - |
| changing-file | anthropic-cc/claude-haiku-5-5 | pi-codemode | 2.0 Δ0.0 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.0 Δ0.0 | 1.0 Δ0.0 |
| changing-file | anthropic-cc/claude-haiku-5-5 | hashline-codemode | 2.3 Δ0.0 | 0.08 Δ0.25 | 0.00 Δ0.00 | 0.00 Δ0.00 | 0.00 Δ0.00 | 1.0 Δ0.1 | 1.0 Δ0.0 |

## Passes per task

| Set | Model | Task | bash-only | scripting | pi-codemode | hashline-codemode |
|---|---|---|---|---|---|---|
| real-fix | anthropic-cc/claude-opus-5-6 | bash-change-expires-anchors | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | classifier-follows-cd | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | compound-command-routing | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | digit-only-anchor | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | drop-markers-count | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | edit-missing-file | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | empty-insert-blank-line | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | find-odd-names | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | full-output-from-metadata | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | grep-paths-from-cwd | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | hint-pipeline-heads | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | markdown-sections | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | notice-every-compaction | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | outside-paths-absolute | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | own-edits-keep-anchors | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-opus-5-6 | word-diff-untouched | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | bash-change-expires-anchors | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | classifier-follows-cd | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | compound-command-routing | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | digit-only-anchor | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | drop-markers-count | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | edit-missing-file | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | empty-insert-blank-line | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | find-odd-names | 3/3 | 3/3 | 3/3 | 2/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | full-output-from-metadata | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | grep-paths-from-cwd | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | hint-pipeline-heads | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | markdown-sections | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | notice-every-compaction | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | outside-paths-absolute | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | own-edits-keep-anchors | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-sonnet-5-6 | word-diff-untouched | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | bash-change-expires-anchors | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | classifier-follows-cd | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | compound-command-routing | 3/3 | 1/3 | 2/3 | 2/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | digit-only-anchor | 0/3 | 0/3 | 1/3 | 0/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | drop-markers-count | 1/3 | 1/3 | 0/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | edit-missing-file | 3/3 | 1/3 | 1/3 | 1/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | empty-insert-blank-line | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | find-odd-names | 3/3 | 3/3 | 1/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | full-output-from-metadata | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | grep-paths-from-cwd | 3/3 | 3/3 | 2/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | hint-pipeline-heads | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | markdown-sections | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | notice-every-compaction | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | outside-paths-absolute | 3/3 | 3/3 | 3/3 | 3/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | own-edits-keep-anchors | 2/3 | 2/3 | 1/3 | 2/3 |
| real-fix | anthropic-cc/claude-haiku-5-5 | word-diff-untouched | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-opus-5-6 | format-regions | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-opus-5-6 | migrate-queues | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-opus-5-6 | number-errors | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-opus-5-6 | release-changelog | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | format-regions | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | migrate-queues | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | number-errors | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-sonnet-5-6 | release-changelog | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-haiku-5-5 | format-regions | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-haiku-5-5 | migrate-queues | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-haiku-5-5 | number-errors | 3/3 | 3/3 | 3/3 | 3/3 |
| changing-file | anthropic-cc/claude-haiku-5-5 | release-changelog | 3/3 | 3/3 | 3/3 | 3/3 |

## Failed runs (37)

- real-fix anthropic-cc/claude-sonnet-5-6 hashline-codemode `find-odd-names#1`: check — find regex by fd finds a name that begins with two dots, but nothing outside the folder
- real-fix anthropic-cc/claude-haiku-5-5 bash-only `digit-only-anchor#1`: check — a digit-only edit anchor set_line "2:" is refused with line 2's current row and writes nothing
- real-fix anthropic-cc/claude-haiku-5-5 hashline-codemode `digit-only-anchor#1`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `digit-only-anchor#1`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 scripting `digit-only-anchor#1`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 scripting `edit-missing-file#1`: check — edit on a missing file a missing move_lines source fails file-not-found and leaves the target untouched
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `drop-markers-count#1`: check — budget cuts end in a marker naming the true count, and set truncated find's summary counts entries, directories included, and sets truncated
- real-fix anthropic-cc/claude-haiku-5-5 bash-only `drop-markers-count#1`: check — budget cuts end in a marker naming the true count, and set truncated build names the lines it cuts from a long error, and the errors past 5
- real-fix anthropic-cc/claude-haiku-5-5 bash-only `own-edits-keep-anchors#1`: check — block copy and move without retyping (Explicit Edit block families) move-source: after a cross-file move, the source's earlier anchors still edit it
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `own-edits-keep-anchors#1`: check — block copy and move without retyping (Explicit Edit block families) move-source: after a cross-file move, the source's earlier anchors still edit it
- real-fix anthropic-cc/claude-haiku-5-5 scripting `own-edits-keep-anchors#1`: check — block copy and move without retyping (Explicit Edit block families) move-between: move_lines with from_path moves the block across files in one call
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `find-odd-names#2`: check — find regex by fd finds a name that begins with two dots, but nothing outside the folder
- real-fix anthropic-cc/claude-haiku-5-5 hashline-codemode `digit-only-anchor#2`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 bash-only `digit-only-anchor#2`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 scripting `digit-only-anchor#2`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 scripting `edit-missing-file#2`: check — edit on a missing file a missing move_lines source fails file-not-found and leaves the target untouched
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `edit-missing-file#2`: check — edit on a missing file a missing move_lines source fails file-not-found and leaves the target untouched
- real-fix anthropic-cc/claude-haiku-5-5 hashline-codemode `edit-missing-file#2`: check — edit on a missing file a missing move_lines source fails file-not-found and leaves the target untouched
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `grep-paths-from-cwd#2`: check — grep names files from the cwd names a file under a path argument from the cwd in summary output
- real-fix anthropic-cc/claude-haiku-5-5 scripting `drop-markers-count#2`: check — budget cuts end in a marker naming the true count, and set truncated build names the lines it cuts from a long error, and the errors past 5
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `drop-markers-count#2`: check — budget cuts end in a marker naming the true count, and set truncated build names the lines it cuts from a long error, and the errors past 5
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `compound-command-routing#2`: check — a command line with several printing parts passes through git log -3; gh pr view 259 --json body keeps every line
- real-fix anthropic-cc/claude-haiku-5-5 scripting `compound-command-routing#2`: check — a command line with several printing parts passes through git log -3; gh pr view 259 --json body keeps every line
- real-fix anthropic-cc/claude-haiku-5-5 hashline-codemode `own-edits-keep-anchors#2`: check — block copy and move without retyping (Explicit Edit block families) move-between: move_lines with from_path moves the block across files in one call
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `own-edits-keep-anchors#2`: check — block copy and move without retyping (Explicit Edit block families) move-source: after a cross-file move, the source's earlier anchors still edit it
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `find-odd-names#3`: check — find regex by fd finds a name that begins with two dots, but nothing outside the folder
- real-fix anthropic-cc/claude-haiku-5-5 scripting `digit-only-anchor#3`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 hashline-codemode `digit-only-anchor#3`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 bash-only `digit-only-anchor#3`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `digit-only-anchor#3`: check — a digit-only edit anchor shows a row the retry can use without a re-read, even after the line changed on disk
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `edit-missing-file#3`: check — edit on a missing file a missing move_lines source fails file-not-found and leaves the target untouched
- real-fix anthropic-cc/claude-haiku-5-5 hashline-codemode `edit-missing-file#3`: check — edit on a missing file a missing move_lines source fails file-not-found and leaves the target untouched
- real-fix anthropic-cc/claude-haiku-5-5 scripting `drop-markers-count#3`: check — budget cuts end in a marker naming the true count, and set truncated build names the lines it cuts from a long error, and the errors past 5
- real-fix anthropic-cc/claude-haiku-5-5 bash-only `drop-markers-count#3`: check — budget cuts end in a marker naming the true count, and set truncated build names the lines it cuts from a long error, and the errors past 5
- real-fix anthropic-cc/claude-haiku-5-5 pi-codemode `drop-markers-count#3`: check — budget cuts end in a marker naming the true count, and set truncated build names the lines it cuts from a long error, and the errors past 5
- real-fix anthropic-cc/claude-haiku-5-5 hashline-codemode `compound-command-routing#3`: check — a command line with several printing parts passes through git log -3; gh pr view 259 --json body keeps every line
- real-fix anthropic-cc/claude-haiku-5-5 scripting `compound-command-routing#3`: check — a command line with several printing parts passes through git log -3; gh pr view 259 --json body keeps every line
