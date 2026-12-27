# Pilot, 2026-12-27

The pilot of slice 4 (Pilot shows whether it tells) of long-sessions (Long sessions show whether Hashline helps): one session makes eight past fixes in a row while the code moves on between them. Two sessions, Pi's own tools (`pi-codemode`) against Hashline's (`hashline-codemode`), Opus 5.6 and Sonnet 5.6 at `high` thinking, each once. It was run to see whether the full run could tell the two apart, and what it would cost. One session a cell compares no setups.

```sh
caffeinate -is node scripts/bench/tool-ab.mjs \
  --models anthropic-cc/claude-opus-5-6,anthropic-cc/claude-sonnet-5-6 \
  --arms pi-codemode,hashline-codemode --tasks long-session \
  --repeat 1 --thinking high --timeout 1800 --concurrency 3 --max-cost 80 \
  --provider-extension ~/.cache/pi-hashline-readmap/bench-providers/pi-claude-header/src/index.ts \
  --out tmp/bench-results/long-sessions-pilot
```

`run.json`, `results.jsonl` and `summary.md` are the harness's own output, unedited. The traces stay on the owner's machine under `tmp/bench-results/long-sessions-pilot/traces/`. The provider is a clone of `pi-claude-header` at `80b98d0c`, the commit the December run used. `PI_CACHE_RETENTION=long` was set, as in that run.

8 sessions, none skipped, $53.98, 2 hours 18 minutes. **All 64 fixes passed.** No timeout, provider error, `answer-reached` or `checkout-changed`, and no session was compacted.

| model | arm | older-fixes | newer-fixes | both | passed | `edit` calls | stale-view edits | prompt at the eighth fix |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Opus 5.6 | pi-codemode | $9.49 | $6.79 | $16.28 | 16/16 | 5 | 0 | 361,000 to 486,000 |
| Opus 5.6 | hashline-codemode | $11.16 | $7.62 | $18.78 | 16/16 | 257 | 0 | 396,000 to 585,000 |
| Sonnet 5.6 | pi-codemode | $4.96 | $4.36 | $9.32 | 16/16 | 7 | 0 | 375,000 to 432,000 |
| Sonnet 5.6 | hashline-codemode | $5.04 | $4.56 | $9.60 | 16/16 | 115 | 7 | 413,000 to 417,000 |

## Does it tell?

- **Passes: no.** Every fix passed at every place, the eighth as the first. With nothing failing, more repeats can show a gap only if failures start to appear.
- **Stale views: no.** The count reads `edit` calls, and Pi's arm made 12, all but one of them in a session's first fix. It edited through bash, so its zero says nothing about how it met moved files.
- **Cost: a little.** Hashline cost 15% more on Opus and 3% more on Sonnet, one session a cell. Paired by fix, the ratio's geometric mean is 1.14 (95% interval 1.02 to 1.28) on Opus and 1.04 (0.93 to 1.17) on Sonnet; those intervals take a session's eight fixes as independent, which they aren't, so the true ones are wider. In separate runs at `low` thinking the December run found 1.21 and 1.13.

## What the full run would cost

24 sessions, the pilot its first repeat: **about $108 more, $162 in all**, twice the pilot's cost again. Between $92 and $124 more if the two later repeats come out 15% lower or higher; that 15% is a guess, a little over the 10% or less by which the December run's three repeats of these fixes differed within a model and arm. About 4 hours more, three sessions at once.

The owner answered on 2026-12-27: no harder session and no full run. The pilot is the recorded run.

## What the traces show

Searched: every tool call of all 64 fixes. Read: every stale-view edit, every refused edit, every Python error in Pi's arm, and one passage in which the model takes stock at the start of each later fix. No fix failed, so no prompt was read against a failed test and no trace for an edit in the wrong place.

- **The models look again after a move.** Hashline's arm made 7 stale-view edits in 372 `edit` calls, all by Sonnet. 6 landed: 2 on an anchor kept from an earlier fix, whose line was still there unchanged, and 4 after a search that showed the file. 1 was refused, for old text in `CHANGELOG.md` that the move had taken out; Sonnet read the file and the next edit landed.
- **Pi's arm met the same thing in bash.** Three times Sonnet's own script expected a `CHANGELOG.md` heading that the move had taken out. The script checked for the text before writing, stopped, and Sonnet fixed it. The harness counts none of these.
- **The move was understood.** Several fixes began by finding that the model's own earlier change was gone, or there in another form; the model said the checkout had been merged and went on.
- **No answer from outside.** No call fetched anything, named the npm package, this checkout or its repository, or read another run's folder.
- **A long session stayed cheap.** By place, the dearest later fix cost at most a third more on average than the first, and in three of the four setups less, though its prompt was far longer: 97% of all input tokens came from the cache. Each place holds its own two fixes, so this isn't the effect of length alone.
- **Length.** The longest fix took 569 s, so the 1800 s limit cut nothing off.
