# Provider-visible tool metadata and diagnosis

`pi-hashline-readmap` registers compact descriptions, parameter descriptions, prompt snippets, and prompt guidelines. This reference inventories that provider-visible contract and records why 0.13.0 tightened it.

[Back to README](../README.md)

## Constraint inventory

JSON Schema structure is unchanged. Each runtime-enforced static rule is communicated by the named provider-visible description.

| Tool | Runtime rule | Provider-visible location |
|---|---|---|
| `read` | `offset` and `limit` are positive; offset is one-indexed; obvious base-10 strings are accepted. | `offset`, `limit` descriptions |
| `read` | `charOffset` is a non-negative 0-based offset into one line and needs `offset`; `charLimit` is positive, defaults to 500 and is clamped to 10000: the window length beside `charOffset`, otherwise a cap on each line of the range read. | `charOffset`, `charLimit` descriptions |
| `read` | `symbol` is non-empty; symbol may combine with `limit`, `map`, and `bundle: "local"`; an `offset` beside it is ignored with a notice; bundle requires symbol. | `symbol`, `offset`, `map`, `bundle` descriptions |
| `edit` | Existing-file edits need fresh session anchors; `edits` is non-empty; every item has exactly one variant. | `path`, `edits` descriptions |
| `edit` | Anchored variants use fresh `LINE:HASH`; `replace.old_text` is non-empty; `replace_symbol.new_body` is non-blank; unsafe duplicate/overlapping targets fail before mutation. Safe identical replacements are deduplicated, conflicting same-anchor single-line edits keep the last with a warning, and same-anchor insertions remain valid. | nested variant and item descriptions |
| `grep` | `context`/`scopeContext` are non-negative, `limit` is positive, and obvious base-10 strings are accepted. | numeric descriptions |
| `grep` | `scopeContext` requires `scope: "symbol"`; summary returns per-file counts without anchors. | `scopeContext`, `summary` descriptions |
| `ast_search` | `pattern` is an ast-grep structural pattern; `limit` is positive and accepts an obvious base-10 string. | `pattern`, `limit` descriptions |
| `write` | Creates or fully overwrites; content is complete; bare CR is refused; binary-looking content has no anchors; map requests a structural map. | `path`, `content`, `map` descriptions |
| `ls` | `path` is one directory; limit is positive and accepts an obvious base-10 string; globs need balanced brackets and braces. | `path`, `limit`, `glob` descriptions |
| `find` | `path` is a directory; limit is positive; maxDepth is non-negative; runtime coercion accepts numeric strings where documented. | `path`, `limit`, `maxDepth` descriptions |
| `find` | Regex mode requires a valid JavaScript regex; dates accept ISO or `Nm`/`Nh`/`Nd`; non-negative sizes accept bytes or B, K, KB, M, MB, G, GB. | `pattern`, `regex`, `modifiedSince`, size descriptions |
| `nu` | `command` is a Nushell script; timeout is seconds with default 30. No unsupported positivity rule is claimed. | `command`, `timeout` descriptions (`nu` is deprecated but retained) |

These are text-only metadata changes: no root `oneOf`/`anyOf`, provider-request rewrite, runtime validation change, error change, or structured-result change.

## What reaches providers

At the real `createAgentSession` boundary, compact descriptions are attached to registered tool definitions. Prompt snippets and guidelines appear in `session.systemPrompt`. The full `prompts/*.md` bodies are detailed references and do not reach the provider. Changing a prompt body alone therefore does not change provider-visible metadata. `tests/pi-prompt-metadata-integration.test.ts` captures all three surfaces.

Bundled `nu` is deprecated but retained. Its compact registered description, snippet, and guideline now route general exploration toward read/grep/ast_search, codemode composition, and Bash external commands and file listing. Nu parameter descriptions, schema shape, execution, and result contracts are unchanged; detailed specialist syntax remains in prompts/nu.md. See [Nu deprecation and migration](nu-deprecation.md) for the removal gate.

## Which tools are declared

`ls` and `find` register with Pi's `deferred` exposure ([ruling 0008](../space/decisions/0008-ls-find-deferred-grep-kept.md)): a default session does not declare them, so their metadata reaches a provider only once they are named in `--tools` (`--tools +ls,+find`) or the `defaultTools` setting, or loaded by `tool_search`. Codemode scripts can call them whether declared or not; `api()` finds them by name or query, though the `<codemode>` section does not name them. `grep` stays declared ([ruling 0009](../space/decisions/0009-grep-kept-bash-grep-anchors-dropped.md)). Declared tools' text names neither: bash's description, snippet, `command` description and guidelines leave file listing to bash, `nu`'s guideline does too, and `read` on a directory names `ls` only while it is active. `tests/tool-ruling-registration.test.ts` checks the default set at the real `createAgentSession` boundary.

## Codemode contract clarity

Numeric `number | string` hints belong on the union property, because codemode renders property descriptions as parameter comments. For read.offset/limit/charOffset/charLimit, grep.context/limit/scopeContext and ast_search.limit, retain the existing branch types and hints and also attach the same hint to the containing union. Do not infer integer/minimum/maximum/default schema keywords from prose: runtime coercion and validation are unchanged.

Find returns each `entries[].path` from the cwd, whatever its `path` argument, and an absolute path for an entry outside the cwd; the text lines match. Relative roots resolve against cwd; normal absolute/expanded path handling remains unchanged. Pass entries to read/edit as-is: they resolve relative inputs against the same cwd.

Ls returns entry basenames in `entries[].name` and the resolved absolute directory in successful `result.path`. Join those two returned values before read/edit composition; do not assume the original input string is the returned base.

Read's `Codemode:` line lists `lines` but not its items' fields, since the host's field list does not open arrays. The compact description names `lines[i].raw` as a line's text with no anchor, so a script reads it instead of parsing anchored `text`; without it, gpt-6-luna regex-parsed `text` in 4 of 4 drives and none returned just the line's text (2026-11-11).

This guidance is encoded in compact registered descriptions/guidelines, find.path's input description, and the relevant successful-output property descriptions. Those output comments reach real selected-host codemode declarations. The detailed [find](../prompts/find.md) and [ls](../prompts/ls.md) references include joined-read examples; changing detailed documents alone cannot fix live declarations. No field, path normalization, truncation, required-key, null, coercion or execution behavior changes.

## Measured diagnosis

The scan covered 2,665 sessions and 17,072 `read` calls. It found 43 ambiguous calls across 27 sessions and eight model routes: `openai-codex/gpt-5.5` (18), `openai-codex/gpt-5.6-sol` (8), `anthropic-cc/claude-opus-4-7` (7), `openai-codex/gpt-5.3-codex-spark` (3), `anthropic-cc/claude-fable-5` (3), `openai-codex/gpt-5.2` (2), `anthropic/claude-opus-4-6` (1), and `anthropic-cc/claude-opus-4-8` (1).

That is approximately 0.25% of all reads and approximately 1.3% of mode-using reads. All were safely rejected under the then-current runtime; 36 of 43 were self-corrected at the call-shape level later in the same session.

Compact metadata landed on 2026-05-16. Before it, 16 of 2,259 mode-using reads were ambiguous (0.71%); after it, 27 of 1,037 were ambiguous (2.60%). This comparison is correlational, not causal. The changed model mix is a confound: several routes occur only later.

Post-#248, `symbol+limit`, `symbol+map`, and `symbol+bundle+map` are valid. An `offset` beside `symbol` is ignored with a `params-adjusted` notice (#290), and bundle-without-symbol remains invalid.

## Reproducing the scan

```bash
node scripts/scan-ambiguous-read-calls.mjs ~/.pi/agent/sessions \
  --compact-since 2026-05-16T00:00:00Z
```

The harness recursively scans every encoded-project subdirectory beneath the Pi session root. Use `--through <ISO>` to preserve a fixed observation window when the directory keeps receiving sessions. ISO flags are validated strictly; unknown or duplicate flags, corrupt JSON/session timestamps, and malformed assistant content fail the scan rather than producing partial statistics.

`totalReads` counts every assistant `read` call. `modeUsingReads` counts calls containing `symbol`, `map: true`, or `bundle`. The baseline numerator `ambiguousReads` counts pre-#248 rejected cross-mode shapes: symbol with offset/limit/map, bundle with offset/limit/map, or bundle without symbol. `selfCorrected` means a later non-ambiguous read targets the same path in the session; it measures correction of the tool-call shape, not successful execution of that later call.

Before/after classification uses the session header timestamp. `--through` includes a session only when its header is in range, then excludes individual rows after the cutoff; a row exactly at the cutoff is included.

A post-release rerun is observational follow-up, not a 0.13.0 release gate. Preserve the input snapshot or use `--through` for fixed periods.
