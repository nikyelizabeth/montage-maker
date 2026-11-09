## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) 1.6.9 FIX-UIREVIEW-DAW-D17d Mix-as dialog primary button
Done: 1, 2a, 2b, 3, 4
Next action: none; re-review 3459c1b follows.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-DAW-D17d-export-dialog
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: UIREVIEW-DAW-D17d-export-dialog
Owns: src/renderer/src/components/music/RenderMixDialog.tsx, src/shared/commands.ts (music.exportWav label/description only), src/renderer/src/components/music/MusicToolbarEstimate.tsx (labels only), src/renderer/src/styles.css (dialog rules only), docs/help/music/export-wav.md, test/commands.test.ts, planning/reports/
Must-not-touch: native audio callback code, src/main/, src/shared/audioRender.ts, stable data, any qa:ui baseline

## Goal
Fix the medium finding of planning/reports/UIREVIEW-DAW-D17d-export-dialog.md in the Mix-as dialog (RenderMixDialog). Read that report first. Board: planning/designs/concept/ExportV2.png (primary action "Export now" = filled brand-pink primary button).

## Platform fit
Reuses: shared `Button` (`kind="primary"`), `Dialog`, `Popover`, `Tooltip`/title from `src/renderer/src/ui`. Registers: nothing new. Specialised: none. Tests: typecheck, test/ui/qaUi.test.ts. New shared pattern: no.

## Differences to fix
| # | Element | Board | App now | Severity |
|---|---|---|---|---|
| 2 | Primary action style | filled brand-pink primary "Export now" | `<Button>` default `kind='secondary'` (RenderMixDialog.tsx:96); looks the same as Cancel once focus leaves it | medium |
| 4 | "?" placement | â€” (app pattern: "?" next to the title it explains) | "?" alone on its own row under the sample-rate line | low (optional) |
| 7 | Stem count hint | "8 Ã— WAV 24-bit" | "2 files" without a reason when more tracks exist | low (optional) |

## Checkpoints
1. Primary action: render button gets `kind="primary"` (keep autoFocus, keep the honest wording "Choose file/folder and renderâ€¦"); Cancel stays secondary. Done when: typecheck clean and the button has `ui-btn-primary`.
2. Optional lows: (a) if the shared `Dialog` lets the `details` "?" sit in the header row or on the same line as "Sample rate: â€¦ (project)", move it there without a new one-off control; otherwise leave it and write the reason; (b) add a short title/tooltip on the stem count, e.g. "Silent or empty tracks are skipped" (only if true per `planStems`). Done when: typecheck clean.
3. Re-shoot: run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-d17d-stems.mjs` (passAll true). Read ExportV2.png AND the 4 new shots `planning/app/shots/daw-d17d-stems-{mirage,light}-{1366x768,1440x900}.png` yourself, compare, and list element | board | app | fixed/MISSING in the report. Refresh `docs/help/music/export-stems-dialog.png` with `npm run help:shot -- <shot> docs/help/music/images/export-stems-dialog.png` if the dialog changed.
4. Report planning/reports/FIX-UIREVIEW-DAW-D17d-export-dialog.md (table finding | fixed/not + reason, real test output), CODEX-REPORT, log line, commit (git add -f for reports/shots).

Tests: `npm run typecheck`, `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts`. Full `npm test` + `npm run build` before the last commit.

A re-review `planning/queue/3459c1b-UIREVIEW-DAW-D17d-export-dialog-recheck.md` already follows this task; do not create another.

## Manager decisions (already made)
- Keep the honest wording "Choose file and renderâ€¦" / "Choose folder and renderâ€¦", not "Export now".
- Button order (primary left, Cancel right) stays (Flexible tier).
- The unified full-page Export screen and "Add to queue" are MISSING/out of scope.
- MP3 default stays 192 kbps (no export-default change without the owner).
- Label typography/one-column layout stays (Flexible tier).
