| set | model | arm | runs | turns | first prompt, tokens | wall time in tools | runs with `edit` or `write` | runs with `codemode` |
|---|---|---|---:|---:|---:|---:|---:|---:|
| real-fix | claude-opus-5-6 | bash-only | 48 | 6.0 | 1608 | 50% | 0 | 0 |
| real-fix | claude-opus-5-6 | scripting | 48 | 5.9 | 2330 | 55% | 0 | 0 |
| real-fix | claude-opus-5-6 | pi-codemode | 48 | 6.0 | 3421 | 55% | 10 | 9 |
| real-fix | claude-opus-5-6 | hashline-codemode | 48 | 6.2 | 7206 | 49% | 48 | 32 |
| real-fix | claude-sonnet-5-6 | bash-only | 48 | 6.5 | 1612 | 54% | 0 | 0 |
| real-fix | claude-sonnet-5-6 | scripting | 48 | 6.7 | 2334 | 58% | 0 | 0 |
| real-fix | claude-sonnet-5-6 | pi-codemode | 48 | 6.2 | 3425 | 54% | 2 | 2 |
| real-fix | claude-sonnet-5-6 | hashline-codemode | 48 | 7.5 | 7210 | 49% | 48 | 33 |
| real-fix | claude-haiku-5-5 | bash-only | 48 | 12.8 | 1611 | 51% | 0 | 0 |
| real-fix | claude-haiku-5-5 | scripting | 48 | 12.1 | 2333 | 53% | 0 | 0 |
| real-fix | claude-haiku-5-5 | pi-codemode | 48 | 12.3 | 3424 | 46% | 16 | 0 |
| real-fix | claude-haiku-5-5 | hashline-codemode | 48 | 14.5 | 7209 | 54% | 34 | 0 |
| changing-file | claude-opus-5-6 | bash-only | 12 | 3.2 | 1441 | 2% | 0 | 0 |
| changing-file | claude-opus-5-6 | scripting | 12 | 3.3 | 2163 | 2% | 0 | 0 |
| changing-file | claude-opus-5-6 | pi-codemode | 12 | 3.2 | 3254 | 2% | 2 | 2 |
| changing-file | claude-opus-5-6 | hashline-codemode | 12 | 3.4 | 7039 | 2% | 12 | 11 |
| changing-file | claude-sonnet-5-6 | bash-only | 12 | 3.6 | 1445 | 2% | 0 | 0 |
| changing-file | claude-sonnet-5-6 | scripting | 12 | 3.4 | 2167 | 2% | 0 | 0 |
| changing-file | claude-sonnet-5-6 | pi-codemode | 12 | 3.8 | 3258 | 2% | 8 | 1 |
| changing-file | claude-sonnet-5-6 | hashline-codemode | 12 | 5.7 | 7043 | 1% | 12 | 2 |
| changing-file | claude-haiku-5-5 | bash-only | 12 | 5.2 | 1443 | 2% | 0 | 0 |
| changing-file | claude-haiku-5-5 | scripting | 12 | 5.1 | 2166 | 2% | 0 | 0 |
| changing-file | claude-haiku-5-5 | pi-codemode | 12 | 4.8 | 3257 | 1% | 12 | 0 |
| changing-file | claude-haiku-5-5 | hashline-codemode | 12 | 6.5 | 7042 | 1% | 12 | 0 |

Wall time in tools, every run of a set: real-fix 52%, changing-file 2%.
