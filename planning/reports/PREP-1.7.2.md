# PREP-1.7.2
Agent: Claude
Result: done (static checks only; no live install, nothing published)

## Gate
- QA-1.7.2c: Result done (npm test 6877 pass / 0 fail, qa:ui pr 726 pass / 0 fail, journeys 58/58, per its commit and report). It supersedes the partial QA-1.7.2 and QA-1.7.2b. No critical/high open.

## Static checklist
| Item | Result |
|---|---|
| Version | package.json and package-lock.json (both entries) 1.7.1 -> 1.7.2 |
| What's new | "Release 1.7.2: Image Studio first slice" added to docs/help/whats-new.md |
| Dependencies | runtime deps unchanged (sharp ^0.35.5 Apache-2.0, libvips 8.18.7 bundled, heic-decode ISC, already in docs/DEPENDENCIES.md); no new packages in the 1.7.2 commits I listed (`git log` shows package.json last touched by PREP-1.7.1) |
| GPL / Lensfun | none linked; docs/DEPENDENCIES.md lists Lensfun database/library as Deferred (legal task), not shipped |
| FFmpeg build / corresponding source / CODEC-LICENSING | not touched by this cut |
| Live install/uninstall | not performed |
| exposed-commands.json | not touched |
| Tests | `node --import ./test/ts-hooks.mjs --test test/whatsNew.test.ts test/updateDataSafety.test.ts`: 14 pass / 0 fail. Typecheck not re-run (no TS changed); QA-1.7.2c ran the full suite on the same source |

## Notes
- Many unrelated modified planning/ files (screenshots, checks) were already in the tree; not committed.
- Ready for the runner's R-release-1.7.2.
