---
from: chat 2026-12-22, shaping windows-best-effort (Windows paths work as Pi's do)
---
# Windows is best effort

Native Windows is supported as best effort: the file-tool tests run on `windows-latest` in CI and a failure there blocks a merge, other Windows problems are fixed as they are reported, and the full suite isn't kept green there. At least four people have filed Windows issues or PRs (#137, #138 to #140, #146, #226), a trial found three bugs behind what failed, and the maintainer has no Windows machine.
