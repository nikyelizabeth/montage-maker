# FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml — report

Agent: claude-opus
Result: done
Release: 1.6.16 (lane A)

## Journey status
Video: Export > Advanced > Review copy (burn-in watermark) — still works end to end (Choose… image, Position, Size, Opacity, preview shows the watermark). Music: Sample editor > Tempo, key and chords — detect, correct, hand-edit beats, Reset — still works. No journey stage regressed.

## What / why
Fixes the 1 medium + 4 low differences from planning/reports/UIREVIEW-FIX-REVIEW-1.6.16-ml.md. Review cap: no further UIREVIEW for this task.

| # | Element | Before | After | Fixed |
|---|---|---|---|---|
| 1 (medium) | Watermark Size / Opacity | Raw `<input type="number">` showing 0–1 fractions ("0.12", "0.35"); clearing Opacity stored 0 (invisible watermark) | Shared `Slider` with percent readout: Size "12 %" (5–100 %), Opacity "35 %" (0–100 %, step 5); double-click resets to default. Stored values stay 0–1 fractions (no project/export format change). `watermarkPercentToFraction` keeps the previous value on empty/invalid input and clamps to range | fixed |
| 2 (low) | Clip / file name + Scene name | Label ran into the second checkbox | One flex row with the shared spacing tokens (gap 12 px measured) | fixed |
| 3 (low) | Review copy label column | "Free text" / "Info position" wrapped; controls started at 6 different x | One label column (`calc(var(--space-8) * 3.5)`), labels `nowrap`; all 8 rows' controls start at x = 457 at 1366x768 | fixed |
| 4 (low) | Choose… accessible name | Only a title; screen reader heard "Choose…" | `aria-label="Choose watermark image"`, visible text stays "Choose…" | fixed |
| 5 (low) | Tempo lock reason | Reason only in `title` (hover); Tempo (BPM) field stayed enabled; chip showed detection % | Tempo (BPM) field disabled too; Halve / Double / field / Set tempo have `aria-describedby` pointing at a screen-reader reason; a small ⓘ InfoTip next to Halve/Double shows it on click/focus (no long hint line, owner rule 2026-11-08); tempo chip reads "from beats" | fixed |

Touched modules: renderer Export setup (burn-in section only) + `exportSetupComplexityHelpers.ts` (two pure helpers), renderer music `MusicAnalysisPanel.tsx`, shared UI library `ui/Fields.tsx` (TextField), `styles.css` (scoped burn-in rules), help pages, harness checks.

## Deviations (Codex decisions)
- `src/renderer/src/ui/Fields.tsx` (not in Owns): the shared `TextField` overwrote a caller's `aria-describedby` with `undefined` when it had no hint/error. Now it merges the caller's ids with its own note id (one line). Needed for cp5 without a one-off control; library-first rule. No other caller passed `aria-describedby` to TextField before (behaviour unchanged for them).
- `src/renderer/src/styles.css` (not in Owns): scoped `section.burn-in-options …` and `.burn-in-checks` rules for cp2/cp3 (tokens only; `section.` prefix to beat `.export-dialog .field { display:flex }`).
- Helpers went into `exportSetupComplexityHelpers.ts` (the existing pure-helper file for ExportSetup) so they are unit-testable without mounting the dialog.
- The tempo-lock ⓘ wraps to its own line inside the narrow sampler popover at 1366x768 (visible in all three shots). Low, left as is (popover width is the pre-existing 1366x768 Sampler More polish item held in queue-hold).

## Tests (real output)
- `npm run typecheck` → `tsc --noEmit` clean.
- `node --import ./test/ts-hooks.mjs --test test/exportSetupComplexityHelpers.test.ts test/musicAnalysisPanel.test.tsx` → `tests 14, pass 14, fail 0` (new: "FIX-UIREVIEW-1.6.16 cp1: watermark Size / Opacity percent <-> stored fraction; empty/invalid keeps the last value, values clamp", "cp1/cp4: burn-in uses the shared Slider in percent; Choose… has a contextual accessible name (source)", "cp5: hand-edited beats lock the tempo field + buttons with a reason reachable without hover; Reset unlocks").
- Full `npm test` (CSS rule) → `tests 6145, pass 6135, fail 0, cancelled 0, skipped 10`.
- `npm run build` OK; `npm run lint:boundaries` → ratchet ok (pre-existing WARNs only); `npm run docs:map:check` was stale → `npm run docs:map` regenerated.

## In-app checks
- `hw.ps1 check planning/app/checks/fix1616-watermark-preview.mjs 1366x768` (extended with cp1–cp4 assertions): final run all PASS, `ok`:
  - cp1 `{"raw":0,"size":"12 %","opacity":"35 %","sizeRange":["5","100"],"opRange":["0","100","5"]}`
  - cp2 `{"gap":12}`; cp3 all 8 labels one line, `xs:[457]`; cp4 `{"byName":true}`
  - Preview watermark top-left `{"tl":137,"ml":73,"bl":1,"br":1}`
  - Flaky note: in 3 earlier runs (CPU 99–100 % while lane B ran checks) the preview canvas had not drawn the watermark image yet (canvas untainted, `wmLoad.ok: true`), so "Preview shows the watermark" failed; the next two runs passed. The check now records `wmLoad`/`dialogOpen` for diagnosis. Listed for FLAKY-CANDIDATES triage; not caused by this change (no preview/engine code touched; `git diff 07a0c04fa HEAD` outside planning is empty).
- `hw.ps1 check planning/app/checks/uireview1616-tempo-lock.mjs <mirage|light|hc> 1366x768` (Enter-in-field step replaced with field-disabled / aria-describedby / ⓘ / "from beats" assertions): 4/4 passed in each theme.

Shots (all Read):
- planning/app/shots/fix1616-wm-picker-mirage-1366x768.png — Size/Opacity sliders "12 %"/"35 %", aligned one-line labels, gap between the two name checkboxes.
- planning/app/shots/fix1616-wm-preview-mirage-1366x768.png — magenta watermark top-left of the preview.
- planning/app/shots/uireview1616-tempo-lock-{mirage,light,hc}-1366x768.png — "from beats" chip, Halve/Double/Tempo field/Set tempo disabled, ⓘ tip.
- Help image refreshed: docs/help/video/images/export-burn-in-mirage.png (from the picker shot).

## Help
- docs/help/video/review-copy-burn-in.md: Size / Opacity in percent, ranges, defaults, keyboard.
- docs/help/music/detect-tempo-key-chords.md: chip "from beats", field + buttons off after hand-edited beats, reason via ⓘ / screen reader.

## Follow-ups
None queued (review-loop cap). Low: ⓘ wrap inside the narrow sampler popover belongs to the held 1366x768 Sampler More polish.
