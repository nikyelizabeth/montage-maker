# PREP-1.7.1
Agent: Claude
Result: done (static checks only; no live install, nothing published)

## Gate
- FIX-REVIEW-1.7.1-ml: Result done.
- QA-1.7.1b: Result partial, no critical/high open. Its one failure (`checkRegistry`, untagged `image-sync-diag.mjs`) is gone: the file now carries `// check: oneoff ...` and `node --import ./test/ts-hooks.mjs --test test/checkRegistry.test.ts` printed `pass 2 / fail 0`. Full suite was 6848 pass / 1 fail in QA-1.7.1b; that failure is this one. I did not re-run the full suite (no source changed since).

## Static checklist
| Item | Result |
|---|---|
| Version | package.json and package-lock.json (both entries) 1.7.0 -> 1.7.1 |
| `npm run typecheck` | clean |
| `test/updateDataSafety.test.ts`, `test/whatsNew.test.ts` | 14 pass / 0 fail |
| What's new | "Release 1.7.1: Live Studio broadcasting (off by default)" added to docs/help/whats-new.md; states it is dark and not tested against a real platform |
| New dependencies | none: package.json / package-lock.json / scripts/ffmpeg / vendor / CODEC-LICENSING / DEPENDENCIES unchanged since the 1.7.0 bump (`git diff --stat` empty), so no notice change needed |
| GPL / libobs | no import or dependency; only two comments say "no libobs" (src/shared/captureGame.ts, src/shared/live/obsImport.ts) |
| FFmpeg build / corresponding source | not touched by this cut |
| Live install/uninstall | not performed |
| exposed-commands.json | not touched |

## Notes
- Many unrelated modified planning/ files (screenshots, checks) were already in the tree; I did not commit them.
- Ready for the runner's R-release-1.7.1.
