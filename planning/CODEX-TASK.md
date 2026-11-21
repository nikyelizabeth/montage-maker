## STATE (updated 2026-11-21 by claude-opus)
Last commit: (this commit) cp3 harness + shots; c0d08105a cp1+cp2
Done: cp1 (M1 dBTP, M3 reverb Off), cp2 (M2 inactive Time/Rate + readout after Note value, M4 utility rows, L1 short Peak mode pills, L2 dynamics segmented centred), cp3 (harness 9 editors x 7 themes x 1366x768 + 1440x900, 0 clipped, every param a Tab stop)
Next action: cp4 help docs/help/music/effects.md (dBTP knob, Off, sync note, utility rows), full npm test, report, log, Status done; cp5 queue 3589i1b UIREVIEW
Failing: none (insertEditor 19/19, typecheck clean)
Files in progress (uncommitted): none of mine (entry tree had unrelated dirty planning/docs files, not committed)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UI-builtin-fx-editors-dynamics-time-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UI-builtin-fx-editors-dynamics-time
Owns: src/renderer/src/components/music/fx/ (dynamics, time, modulation, saturation, utility editors), src/renderer/src/components/music/insertStrip.css, src/shared/music/dynamicsCurve.ts (new pure helper), src/main/ (status read of grDb only, reuse the MX5a path if landed), test/, docs/help/ (music effects page + images), test/fixtures/ui-feature-inventory.json (regenerated), planning/app/checks/fx-editors-dyn-time.mjs, planning/app/shots/fx-dyn-time-*
Must-not-touch: native/, src/shared/audioInserts.ts parameter tables, Mixer strip layout, the 3589h generic/EQ editors except shared fixes, planning/reports/fidelity/SIGNOFF.md
Tests: typecheck; test/insertEditor.test.tsx (+ any editor test you touch); harness fx-editors-dyn-time; full npm test + build before the last commit (CSS change: full npm test is mandatory)

## Goal
Fix the medium differences from planning/reports/UIREVIEW-UI-builtin-fx-editors-dynamics-time.md (review 2026-11-19, verdict FAIL). Each one was checked against the current code on develop (InsertEditor.tsx, FxVisual.tsx), not only the old shots. Only renderer formatting and layout changes: do not change the audioInserts.ts parameter tables or the native code.

## Platform fit
Reuses: InsertEditor/ParamControl, the shared Switch/Segmented/Knob, design tokens. Registers: nothing new. Specialised: per-effect formatting only. New shared pattern?: no (ParamControl already accepts `format`; a `disabled`/`inactive` hint may be added to ParamControl as a shared fix).

## Differences to fix (from the review)
| # | element | now | wanted | sev |
|---|---|---|---|---|
| M1 | Limiter Ceiling knob unit | knob reads "-1.0 dBFS" while the curve and Peak mode say True peak / dBTP (FxVisual.tsx:48 switches unit, the knob does not) | in True peak mode the knob value reads dBTP (format override in the editor, like the conv `offAtZero` path); Sample peak keeps dBFS. 3589i cp1 asked for "ceiling in dBTP" | medium |
| M2 | Delay (and chorus/flanger rate if synced) Time knob while Tempo sync is on | Time knob looks active at "350 ms" next to the readout "1/4 = 500 ms at 120 BPM": two values for the same thing | while sync is on, the Time knob is shown inactive (dimmed + `aria-disabled` or a title "Not used while Tempo sync is on"; still reachable by keyboard so it can be set for when sync is off), and the readout sits next to Tempo sync / Note value, not alone above the knobs | medium |
| M3 | Algorithmic reverb Low cut / High cut at 0 | "High cut 0 Hz" (0 = off per audioInserts.ts comment "below 20 Hz / below 1000 Hz = off"), which reads as "everything cut" | show "Off" below the off threshold for reverb too (extend the CONV_OFF_AT_ZERO/offAtZero formatting, InsertEditor.tsx:103-104 and :307, to the algorithmic reverb's lowcut/highcut and use the documented off thresholds) | medium |
| M4 | Utility layout | 5 switches mixed into the knob grid (Invert left beside Width, Invert right / Mono / Swap / DC filter on a row, Dry/wet alone on a third row); labels wrap ("Invert left", "Swap left / right") | knobs in one row (Gain, Balance, Width, Dry/wet), switches in their own row or column with one-line labels, same order as the strip (MX5b) labels | medium |
| M5 | Evidence gap | no shots exist for gate, chorus/flanger, saturation; the 1440x900 reverb shots predate the RT60 fix; all shots predate later editor changes (live GR 4ea24935f, ME4 layout 4dfa2628c) | re-shoot all editors (compressor, gate, limiter, delay, chorus/flanger, reverb, saturation, utility) in 7 themes at 1366x768 + 1440x900 with the current build | medium |
| L1 | Limiter Peak mode | "Sample peak" wraps to two lines in the segmented control | one line (shorter label "Sample" / "True peak" with the full name in the tooltip, or a wider control) | low |
| L2 | Compressor bottom row | Key high-pass, Detector segmented, Dry/wet sit on different baselines | align them on one row baseline | low |

## Checkpoints
1. M1 + M3 formatting (InsertEditor format overrides), with insertEditor tests: limiter true peak value text contains "dBTP", sample peak "dBFS"; reverb highcut 0 renders "Off". Done when: the tests pass and typecheck is clean.
2. M2 delay sync inactive Time knob + readout placement, and M4 utility layout, L1, L2. Done when: insertEditor tests cover the inactive Time knob (aria-disabled or title) and the utility switch row; typecheck clean.
3. M5: extend planning/app/checks/fx-editors-dyn-time.mjs to gate, chorus/flanger and saturation; run it through `planning/hw.ps1 check` in 7 themes at 1366x768 and 1440x900. Done when: Read the new app shots AND planning/designs/concept/MixerV2.png yourself, report a table element | before | after | fixed/MISSING-with-reason, every M row fixed.
4. Help: docs/help music/effects.md text/images updated where the screens changed (Ceiling dBTP, Off, sync note). Full npm test + build before the last commit. Report planning/reports/FIX-UI-builtin-fx-editors-dynamics-time-review.md, log line, Status: done.
5. Queue `planning/queue/3589i1b-UIREVIEW-UI-builtin-fx-editors-dynamics-time-fix.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md, Depends: FIX-UI-builtin-fx-editors-dynamics-time-review). It is the LAST review round (review-loop cap): further differences go to queue-hold polish, no further fix task.

## Manager decisions (already made by the reviewer)
- No board exists for effect editors: MixerV2.png styling + docs/spec/ux-guidelines.md + consistency with the 3589h editors are the target.
- The GR meter "honest empty state" finding from the old shots is superseded: live GR reaches every insert editor since 4ea24935f. Only check that it still shows "â€“" when the engine is stopped.
- Studio and Hardware skins look the same as Mirage inside this dialog in the old shots. That is not a defect of this task (shared dialog tokens); only report it if a control is unreadable.
- Do not edit audioInserts.ts (must-not-touch): fix units and Off labels with renderer formatting only.
