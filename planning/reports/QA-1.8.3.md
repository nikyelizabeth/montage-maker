# QA-1.8.3

Agent: claude
Result: done (with two flagged gate items below, none critical/high in product code)

## Journey status (1.8.3 Captions / text / podcast / takes / boards)
All pass via `planning/hw.ps1 check` (isolated temp data):
| Journey | Check | Result |
|---|---|---|
| Captions J2 (add, .srt export, preview vs export) | captions-4925b.mjs | ALL PASS 11 |
| Text edit by transcript | ca-text-edit.mjs | ALL PASS 20 |
| Podcast interview | ca-podcast.mjs | ALL PASS 14 |
| Take stacks | ca-take-stacks.mjs | ALL PASS 13 |
| Boards (storyboard) incl. protected | ca-boards.mjs | ALL PASS 19 |

## Commands
- `npm run typecheck`: clean.
- `npm test` (full): ONE failure, `test/commands.test.ts` "the command map document lists every command id": `documents.newStoryboard missing from the command map`. Cause: docs row not updated when the command was added. FIXED (docs only: added the id to the Documents row in docs/spec/2026-11-03-ui-command-map.md). Re-run `commands.test.ts`: 29 pass, 0 fail. All other tests in the full run passed (dot reporter, no other failures).
- `npm run build`: OK (only existing INEFFECTIVE_DYNAMIC_IMPORT warnings).
- `npm run audit:release`: OK, no high/critical production advisories (1 low, katex, deferred to 5225, already recorded).
- `npm run bench:budgets`: 25 metrics, 5 unmeasured, 0 warning, 0 failing (warn-only profile).
- `npm run health:check`: FAIL, 3 NEW high-complexity functions (threshold 40): `scene3d/validate.ts::validateScene` 83, `documents/ops.ts::applyMindMapOp` 48, `scene3d/cpu/rasterize.ts::renderCpu` 46. Not 1.8.3 code (scene3d / documents work). Not a data-loss/security issue; baseline NOT updated (would weaken the gate). Follow-up queued: `planning/queue/2000z2b-FIX-health-complexity-1.8.3.md` (runs before PREP). No flaky reruns, so FLAKY.md unchanged.
- `build:native` / `test:native`: not run (audio untouched in 1.8.3).
- `npm run qa:ui` (pr matrix): 731 checks, 725 pass, 1 fail, 5 untested (login/live/capture/image/documents "not present in this build", harness gaps). The 1 fail (harness severity high): `browser real OS clicks` with `fileOk:false`. Evidence: the File-menu real clicks were delivered to a foreign window (`hwndTitle=ChatGPT`, same screen coords on a multi-monitor desktop), while Edit/View/page pill/account/All bookmarks real clicks into "Montage Mirage Dev" passed. Re-running `browser-real-clicks.mjs` alone reproduced the same File-menu result with the same ChatGPT window overlapping. Assessment: desktop-environment interference, not a product defect; NOT confirmed in a clear desktop. Needs a re-run with the ChatGPT window moved off the Montage test area (manager/owner action, I cannot move other apps).

## Open
- No critical/high product defect found. Open gate items: health:check complexity (follow-up queued), qa:ui File-menu real-click check (environmental; re-run on a clear desktop).

## Commits
- Docs fix and this report: see git log (Claude).
