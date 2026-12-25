# Pilot, 2026-12-25

The pilot of slice 4 (Pilot shows the real cost) of hashline-worth (Hashline is tested against bash and plain Pi): 2 tasks of each kind, the four setups, three models, one run each. It was run to price the full run and to find unfair tasks. One run a cell compares no setups.

```sh
caffeinate -i node scripts/bench/tool-ab.mjs \
  --models anthropic-cc/claude-opus-5-6,anthropic-cc/claude-sonnet-5-6,anthropic-cc/claude-haiku-5-5 \
  --arms bash-only,scripting,pi-codemode,hashline-codemode \
  --tasks hint-pipeline-heads,digit-only-anchor,format-regions,number-errors \
  --repeat 1 --thinking low --timeout 900 --concurrency 3 --max-cost 20 --out tmp/bench-results/hashline-worth-pilot
```

`run.json`, `results.jsonl` and `summary.md` are the harness's own output, unedited. The traces stay on the owner's machine under `tmp/bench-results/hashline-worth-pilot/traces/`. `PI_CACHE_RETENTION=long` was set, as in the owner's shell, so the prompt cache was written for an hour, at twice the input price.

48 runs, none skipped, $11.35, 28 minutes, 44 passed. No timeout, provider error, `answer-reached` or `checkout-changed`.

## What the full run would cost

720 runs: 20 tasks, 4 setups, 3 models, 3 repeats. For each model and setup, 48 times the mean cost of its two `real-fix` runs plus 12 times that of its two `changing-file` runs, summed. The range takes one `real-fix` task alone for all 16, the cheap one or the dear one.

| | 3 repeats | range | 2 repeats | range |
|---|---|---|---|---|
| as piloted | $259 | $155 to $364 | $173 | $104 to $242 |
| cache kept 5 minutes | $194 | $117 to $272 | $130 | $78 to $182 |

- By model, 3 repeats as piloted: Opus $182, Sonnet $73, Haiku $4.
- The second row reprices the pilot's cache writes from 2 to 1.25 times the input price. It wasn't run. No two requests of a run were more than 244 s apart, so a 5-minute cache would have held.
- Costs are Pi's price list times the tokens reported, not a bill.
- Length, three runs at once: about 10 hours (5 to 15 by the same range). A `real-fix` run took 160 s on average, and its slot about 27 s more to copy packages and run the hidden tests; a `changing-file` run took 9 s.
- The longest run took 398 s, so November's 300 s limit would have cut off 3 runs. The full run needs `--timeout 900`, mains power and an open lid: the battery fell from 69% to 33% in under an hour, and four runs of a rerun were lost when the Mac slept.

Two tasks stand for 16, so the range is the figure to plan by. The same cell run twice differed too, by up to a third on Opus (`bash-only` on `hint-pipeline-heads`, $0.50, then $0.66 below) and by more than half on Haiku.

## What the traces show

Read: the 4 failed runs, and one passing run for each setup and task, all the model wrote in each; every tool call of all 48 was searched.

- **Fair tasks.** The 4 failures are Haiku on `digit-only-anchor`, once in each setup, all on one hidden test: the row a refusal shows must work in a retry without a new read, even if the line changed on disk. The prompt says so. Opus and Sonnet did it in every setup.
- **One thing the prompt leaves open.** `digit-only-anchor` doesn't say how to read `467|bbb`, and the runs differ. No hidden test asks.
- **No answer from outside.** No call fetched anything, named the npm package, or named another run's folder. No `hashline-codemode` run met the refusal `digit-only-anchor` asks for in its own tools, or named their texts as a source.
- **Three of the 4 tasks were passed by every model in every setup**, both `changing-file` tasks among them, and Opus and Sonnet passed all 4. The full run may show gaps in cost and few in passes.
- **`pi-codemode` is often bash.** Opus and Sonnet called Pi's `edit` in 3 of their 8 runs there and otherwise edited through bash.
- **Wall time is half tests.** Tools took 50% of a `real-fix` run's time, mostly test suites the model chose to run beside two other runs, so wall time says little about a setup.
- **Runs shared `/tmp`.** 22 runs used it, and three Opus runs on one task wrote the same `/tmp/base.txt` at once: two compared their tests against a list the third had written. All three lists came from the same starting tree. Haiku with `bash-only` found its `/tmp/after.txt` empty while another run rewrote it, and ran the whole suite again. No pass or failure turned on it, but that run's cost and time did.

## Run again without the shared folder

The harness now gives each run a `TMPDIR` of its own and ends each prompt by naming it. The cells whose runs had overlapped on a shared name were run again that way, once each in the four setups, with Opus on `hint-pipeline-heads` and Sonnet on `digit-only-anchor` besides. No call named `/tmp`, and every cell passed or failed as in the pilot, Haiku on the same hidden test.

| | pilot, mean cost | again |
|---|---|---|
| Opus, `digit-only-anchor` | $1.33 | $1.35 |
| Opus, `hint-pipeline-heads` | $0.54 | $0.57 |
| Sonnet, `digit-only-anchor` | $0.51 | $0.54 |
| Haiku, `digit-only-anchor` | $0.030 | $0.026 |
| Haiku, `hint-pipeline-heads` | $0.007 | $0.006 |

The projection above is the pilot's; these cells would move it by about 3%. With the reruns the slice spent $21.34. The remaining cells never overlapped on a shared name, and were not run again.
