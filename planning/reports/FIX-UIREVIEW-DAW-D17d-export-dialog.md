# FIX-UIREVIEW-DAW-D17d-export-dialog: Mix-as dialog primary button, "?" placement, stem count hint
Agent: claude-opus
Result: done

Journey: Music Studio > Mix as audio file (one mix and stems, WAV/AIFF/FLAC/MP3) still passes end to end (harness passAll true, all 4 formats render stems + mix). No journey stage regressed.

## What and why
Fixes the medium finding (#2) and both optional lows (#4, #7) of `planning/reports/UIREVIEW-DAW-D17d-export-dialog.md`.

Touched: `src/renderer/src/components/music/RenderMixDialog.tsx`, `src/renderer/src/styles.css` (one dialog rule `.render-mix-rate-row`), `docs/help/music/export-wav.md`, `docs/help/music/images/export-stems-dialog.png`. No change to commands.ts, MusicToolbarEstimate, main, audioRender or baselines.

| # | Finding | Status |
|---|---|---|
| 2 (medium) | Render button used secondary style | **Fixed**: `<Button kind="primary" autoFocus …>` (shared Button, `ui-btn-primary`); Cancel stays secondary; wording unchanged ("Choose file/folder and render…") |
| 4 (low) | "?" alone on its own row | **Fixed**: the shared `Dialog` has no header slot (`details` renders as a row under the body, Dialog.tsx:100), so the same shared `Popover` moved onto the "Sample rate: 48 kHz (project)" line (`.render-mix-rate-row`, flex row). No new control; the `details` prop is no longer used here |
| 7 (low) | "2 files" without a reason | **Fixed**: `title` on the count: "Muted, empty and (when some tracks are soloed) unsoloed tracks are skipped". True per `audibleStemTracks` (audioRender.ts:310-312: `!t.mute && has(t) && (!anySolo || t.solo)`). Same sentence added to the "?" popover and to the help page |

## Board vs app (read ExportV2.png and all 4 new shots myself)
| Element | Board (ExportV2) | App (new shots) | Status |
|---|---|---|---|
| Primary action | filled brand-pink "Export now" | filled brand-pink "Choose folder and render…" in mirage and light, 1366x768 and 1440x900 | fixed |
| Secondary action | outlined "Add to queue" | outlined "Cancel" | ok |
| "?" help | none on board | small "?" on the sample-rate line, no extra row; dialog ~12 px shorter | fixed |
| Stem count | "8 × WAV 24-bit" | "2 files" with hover reason | fixed (tooltip not visible in a static shot) |
| Button order | Add to queue, Export now (primary right) | primary left, Cancel right | Flexible (manager decision) |
| Field labels/grid | small muted labels, 2–3 columns | larger labels, one column | Flexible (manager decision) |
| Full-page Export screen, Add to queue | present | modal | MISSING (out of scope, manager decision) |
| Fit at 1366x768 | — | dialog top ~152 px, bottom ~617 px, no scroll, nothing under taskbar | ok |

Shots: `planning/app/shots/daw-d17d-stems-mirage-1366x768.png`, `daw-d17d-stems-light-1366x768.png`, `daw-d17d-stems-mirage-1440x900.png`, `daw-d17d-stems-light-1440x900.png`. Help image refreshed from the mirage 1440x900 shot.

## Tests (real output)
- `npm run typecheck`: `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts`: tests 10, pass 10, fail 0.
- `npm run build`: client, preload and main built (✓ built).
- Harness `planning/hw.ps1 check planning/app/checks/daw-d17d-stems.mjs` (after build): `"passAll": true`, stemCount "2 files", helpBehindPopover true, 4 formats done. (A first run before `npm run build` shot the old bundle; that is why the build ran before the second run.)
- `npm test`: tests 3073, pass 3072, fail 0, cancelled 0, skipped 1.

## Decisions
- Codex decision: "?" goes on the sample-rate line rather than in the header, because changing the shared Dialog (adding a header slot) is outside Owns and would be a shared-pattern change.
- Manager: delete: none.

## Follow-ups
None. The re-review `planning/queue/3459c1b-UIREVIEW-DAW-D17d-export-dialog-recheck.md` already follows.
