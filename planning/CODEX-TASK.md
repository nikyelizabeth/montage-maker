## STATE (updated 2026-11-21 by claude-opus)
Last commit: (this commit) UIREVIEW-R12b-multiband: verdict PASS, crossover lines clear the axis ticks
Done: 1, 2, 3
Next action: none - task done (verdict PASS, no fix task; low items held in the report)
Failing: none (docs:map:check stale only from unrelated dirty test/ files in the working tree; not committed)
Files in progress (uncommitted): none

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-multiband
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-multiband
Owns: planning/app/checks/*multiband*.mjs, planning/app/shots/*multiband*, docs/help/music/strip-multiband.md, docs/help/music/images/strip-multiband*, src/shared/offlineHelpPages.generated.ts, src/renderer/**/music/**/multiband*, planning/reports/UIREVIEW-R12b-multiband.md
Must-not-touch: native/**; src/shared/audioInserts.ts parameter table / ids; stable checkout/data; runner/release scripts
Patent: none known
Tests: npm run typecheck; test/multibandEditor.test.tsx; planning/app/checks/strip-multiband.mjs (1366x768 + 1440x900)

# Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the Multiband compressor editor added by
R12b-multiband (see planning/reports/R12b-multiband.md): band drawing above the knobs (log 20 Hz..20 kHz, crossover lines,
per-band gain line, ratio / "off" labels, look-ahead note) with the shared GR meter; Bands 3/4/5 segmented; only the
crossovers and band controls in use shown; generic knob grid for 20 (3 bands) to 32 (5 bands) controls.
No board exists for this editor: review against docs/spec/ux-guidelines.md and the other built-in effect editors.

## Checkpoints
1. Run planning/app/checks/strip-multiband.mjs at 1366x768 and 1440x900 (shots in all 7 themes + 5-band shot + GR shot),
   Read the shots. Done when the difference table (element | expectation | app | fixed / reason) is in the report.
2. Usability: with 5 bands the editor shows 32 knobs in one grid - judge whether per-band grouping (e.g. a band selector
   or one row per band) is needed; keyboard Tab order and focus ring on the Bands segment. Done when the verdict names it.
3. Verdict + at most ONE fix task (review-loop cap) for high/medium differences.

## Manager decisions (carried over from R12b-multiband, claude-opus)
- Minimum-phase Linkwitz-Riley crossovers only; linear phase not built (needs long FIR latency + per-insert buffers);
  listed under Limits in the help page.
- One GR meter (most reduction of any band); per-band meters would need a Meter/protocol change - not in scope.
- Bands and Look-ahead are choices (not automatable): band count restarts state, look-ahead changes the PDC latency.
