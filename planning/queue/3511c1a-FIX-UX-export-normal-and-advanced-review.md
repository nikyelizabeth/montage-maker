# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UX-export-normal-and-advanced-review
Release: 1.6.10
Lane: A
Size: medium
Depends: UIREVIEW-UX-export-normal-and-advanced-build
Owns: src/renderer/src/components/ExportSetup.tsx (+ ExportNormal.tsx / ExportAdvanced.tsx / ExportSummary.tsx), src/renderer/src/components/RenderDialog.tsx (mount only), src/renderer/src/components/music/RenderMixDialog.tsx (Music goals route only), src/shared/exportGoals.ts, src/renderer/src/store/exportRequest.ts, src/shared/types.ts (optional `exportView` app-settings key only), i18n strings, styles for the new components (shared tokens/components), test/exportGoals.test.ts + new renderer tests, planning/app/checks (one export check), docs/help export page, planning/reports, planning/mockups/export-normal-advanced/
Must-not-touch: ExportRequest / RenderRequest wire format, RenderSettings field meanings, saved presets (load unchanged), export defaults, render pipeline (src/main render/encode, ffmpeg args), native/, entry-point commands and shortcuts, planning/reports/fidelity/SIGNOFF.md
Overlap-ok: no

# Goal
Fix the medium differences from planning/reports/UIREVIEW-UX-export-normal-and-advanced-build.md (verdict FAIL, no high). Boards: planning/mockups/export-normal-advanced/01-normal.html, 02-advanced.html (PNG renders planning/app/shots/board-export-*.png); spec planning/design/EXPORT-DIALOG.md. This is the ONE fix round (review-loop cap): anything left after it goes to queue-hold for visual polish, not a second fix task.

# Platform fit
Reuses: shared Dialog, ChoiceCards, SegmentedControl, Button, ExportEstimatePanel summary, ExportChecks. Registers: nothing new. Specialised: Music route keeps its own controls. New shared pattern: none (a fixed-top dialog option on the shared Dialog is allowed if needed).

# Manager decisions already made
1. (3511c) Footer keeps Cancel + Export; no "Add to queue" button. Titles stay "Export video" / "Mix as audio file". Music Advanced stays one pane with headed groups. Music Video sound goals hand over to the Music mix window.
2. (review) The Normal/Advanced switch must not move between views in either window at any size: anchor the export dialog to a fixed top offset (or a fixed height) instead of vertical centring. Body scrolls; footer always visible.
3. (review) The estimate moves to the footer as one line (the ExportEstimatePanel summary text, e.g. "≈ 2.7 MB · up to 3 s · 51 GB free") with the details behind the existing "Estimate details" disclosure; the Normal summary line also gets "≈ size · about time" from the same estimate. Keep the toolbar estimate chip's "open with details expanded" behaviour.
4. (review) Advanced Video: remove the "Quick choice" (YouTube / Phone / TV) row from Advanced (Normal's goal cards already offer it; one job = one control); "Before you export" moves below the section pane (or into the footer area) so the nav + pane start right under the header, as on the board. Nothing is lost: every Quick choice maps to a Normal goal.
5. (review) Music footer uses the same order as Video: secondary (Cancel) left of primary, primary rightmost. Primary label stays "Choose file and render…" (honest: a file dialog opens) — order is the fix, not the wording.

# Differences to fix (from the review)
| # | Element | Board | App now | Fix |
|---|---|---|---|---|
| 1 | Switch position | same place both views | moves vertically: Video 1920 (~22 px), Music 1366 (218 → 137) and 1920 | decision 2 |
| 2 | Summary line | … · ≈ MB · about time · encoder | no size/time | decision 3 |
| 3 | Estimate | one footer line | full 8-row panel in body; Video Normal scrolls at 1366 | decision 3 |
| 4 | Advanced top (Video) | nav + pane under header | Before you export + Quick choice above the nav | decision 4 |
| 5 | Footer order | primary right | Music primary left, Cancel right | decision 5 |
Low (do only if cheap, else leave to polish): close X inside the header row next to "?"; Advanced Format and encoder as selects; Music Advanced "Show technical summary".

## Checkpoints
1. Switch fixed (decision 2). Done when: harness check asserts the switch's bounding rect (x, y) is identical in Normal and Advanced for Video, Music, Music Video at 1366x768 and 1920x1080.
2. Estimate to footer + summary size/time (decision 3). Done when: Video Normal at 1366x768 shows Before you export without scrolling the body (harness), the footer shows the one-line estimate, and a renderer test checks the summary contains "≈".
3. Advanced top area (decision 4). Done when: harness Advanced Video shows the section nav as the first body element and no "Quick choice" text; ExportChecks still rendered in Advanced; existing tests pass (test/inspector.test.ts UI-8 unchanged).
4. Music footer order (decision 5). Done when: harness checks Cancel is left of the primary button in both windows.
5. Re-shoot with planning/app/checks/ux-export-normal-advanced.mjs at 1366x768 and 1920x1080 (all 7 themes), recompose the 5 side-by-sides with `npm run fidelity:compose -- <board> <app> <out>`, Read both images for each, and write the board | app | fixed table in planning/reports/FIX-UX-export-normal-and-advanced-review.md. Full `npm test` + `npm run build` before the last commit (CSS rule). Then queue the review `planning/queue/3511c1b-UIREVIEW-FIX-UX-export-normal-and-advanced-review.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md; review-loop cap: that review sends any remaining differences to queue-hold, no further fix task).

Commit each checkpoint; subjects end with "(Claude)".
