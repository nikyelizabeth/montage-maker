## STATE (updated 2026-11-15T09:00 by claude-opus)
Last commit: (this commit) 1.6.12 mix: FIX-R12b-strip-finish-review
Done: cp1 cp2 cp3 cp4 cp5 cp6
Next action: none (task done; no follow-up; review-loop cap so no second UIREVIEW)
Failing: none
Files in progress (uncommitted): none of this task's (dirty-on-entry paths left as found)

# Task

Status: done
Output: see planning/reports/FIX-R12b-strip-finish-review.md and the CODEX-LOG line
Model: opus
Agents: claude-opus
Id: FIX-R12b-strip-finish-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-strip-finish
Owns: planning/reports/FIX-R12b-strip-finish-review.md, src/shared/mixerView.ts, src/renderer/src/components/music/fx/FxVisual.tsx, planning/app/checks/strip-de-esser.mjs, planning/app/shots/strip-de-esser-*, test/stripDeEsserEditor.test.ts, docs/help/music/strip-de-esser.md, docs/help/music/images/strip-de-esser.png
Must-not-touch: native/ (if native does not publish gain reduction for the de-esser, see cp1), planning/reports/fidelity/SIGNOFF.md, any baseline
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/stripDeEsserEditor.test.ts (+ the FxVisual/mixerView suites you touch)
Patent: none known

# Goal
Fix the differences from planning/reports/UIREVIEW-R12b-strip-finish.md (De-esser editor in "Effects on <track>"). Review-loop cap: no second UIREVIEW; self-review in this task.

## Checkpoints
1. (medium) Live reduction indicator: show the shared `GrMeter` (FxVisual.tsx) for `deEsser` inserts, fed with the same `grDb` path the Compressor uses. First check whether the engine reports gain reduction for the de-esser insert (trackMeters `gr`). If it does: wire it. If it does not: do NOT touch native/ here; show the meter only when a value arrives, and queue a native follow-up `3712b1b-NATIVE-deesser-gr-report.md` (Model: opus, Lane: A) and record it in the report. Done when: a unit test shows FxVisual renders the GR meter for a deEsser insert with grDb, and the harness shot while the s-bursts play shows a non-zero GR (or the follow-up file exists with the reason).
2. (low) Readout wording: shorter, plain sentence that does not repeat every knob, e.g. "Cuts the highs above 6.0 kHz by up to 6.0 dB when they pass -30 dB" (Wideband: "Turns the whole signal down ..."; Listen text unchanged). Update `deEssReadout` tests. Done when tests pass.
3. (low) Same Frequency format in knob and readout (both "6.0 kHz" or both "6 kHz"; pick the knob's shared formatter). Done when the shot shows the same text.
4. (low) Second row: align Listen to a knob column and give it a caption like Mode has ("Detector" or "Monitor"), with tooltip "Hear only what the de-esser detects". Done when the shot shows Mode | Listen | Dry/wet aligned to columns.
5. (low) Keyboard: add steps to planning/app/checks/strip-de-esser.mjs: Tab to Mode, ArrowRight selects Wideband, Space on Listen toggles it, focus ring visible (one focus shot). Done when the check passes and the focus shot is Read.
6. Re-shoot: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/strip-de-esser.mjs 1366x768` and 1440x900 (after `npm run build`); Read every theme shot at both sizes and the compressor comparison shot; write a fidelity table (element | review | app | fixed / MISSING-with-reason) in the report. Refresh the help image if it changed. Done when committed.

Commit rule: one commit per checkpoint group, subject ends with "(Claude)"; full `npm test` + `npm run build` before the last commit.

## Manager decisions (made by the reviewer, UIREVIEW-R12b-strip-finish)
- Readout stays in the shared visual slot above the knobs (builder decision accepted); only its content changes.
- "Listen" keeps its name (common term); clarity comes from caption + tooltip.
- If native GR reporting is missing for the de-esser, that native change is a separate task, not part of this UI fix.
