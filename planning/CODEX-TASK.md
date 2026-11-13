## STATE (updated 2026-11-13 by claude-opus)
Last commit: 88eb4e77 UI-builtin-fx-editors-dynamics-time cp1-cp3 (Claude)
Done: cp1, cp2, cp3; report + follow-up queue/3499uib (cp4)
Next action: none in this task; cp4 runs as 3499uib after MX5c + UI-builtin-fx-editors-cp3
Failing: none
Files in progress (uncommitted): none of mine (test/j2kProbe.scratch.test.ts is not this task's)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UI-builtin-fx-editors-dynamics-time
Release: 1.6.11
Lane: A
Size: medium
Depends: UI-builtin-fx-editors, NATIVE-builtin-fx-dynamics-truepeak-sidechain, NATIVE-builtin-fx-delay-reverb-chorus, NATIVE-builtin-fx-saturation-utility
Owns: src/renderer/src/components/music/fx/ (dynamics, time, modulation, saturation, utility editors), src/renderer/src/components/music/insertStrip.css, src/shared/music/dynamicsCurve.ts (new pure helper), src/main/ (status read of grDb only, reuse the MX5a path if landed), test/, docs/help/ (music effects page + images), test/fixtures/ui-feature-inventory.json (regenerated)
Must-not-touch: native/, src/shared/audioInserts.ts parameter tables, Mixer strip layout, the 3589h generic/EQ editors except shared fixes
Tests: typecheck; editor render tests + dynamicsCurve test; harness check; full npm test + build before the last commit (CSS change: full npm test is mandatory)

## Goal
Part 2 of the built-in effect editors (same Platform fit as 3589h): visual editors for compressor/gate/limiter, delay/reverb/modulation, saturation and utility.

## Platform fit
Same as planning/queue/3589h-UI-builtin-fx-editors.md (reuse InsertStrip, design-system controls, commands registry, no new window type). New shared pattern?: no.

## Checkpoints
1. Dynamics: transfer curve from `dynamicsCurve.ts` (threshold/ratio/knee; test against native static-curve values Â±0.1 dB), live gain-reduction meter from `grDb` (no meter when the engine is not running: honest empty state), key source + key filter, gate look-ahead, limiter mode sample/true-peak with ceiling in dBTP.
2. Time/modulation: delay sync toggle + note-value picker (1/1â€¦1/32, dotted, triplet) showing the resulting ms at the current tempo; reverb pre-delay/decay with a simple decay envelope drawing; chorus/flanger mode, rate (Hz or synced), depth.
3. Saturation/utility: mode segmented control, drive, oversampling; utility width/polarity L/R/mono/swap toggles with the same labels as the strip (MX5b) where they exist.
4. Harness shots (compressor, limiter, delay, reverb, utility) in all 7 themes at 1366x768 and 1440x900, keyboard walk. Help page extended with real shots and a truthful tutorial step "Glue a drum bus and limit the master". DAW-FEATURE-MATRIX row E "Built-in effects" updated to what is now usable. Report with self-check table (no board: MixerV2.png styling). The review 3589i1 is already queued. Status: done.

## Rules
Help text stays out of the way. Honest UI. All-themes gate.

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- Split from 3589h to keep each UI task within 1â€“3 hours and each review small.

## Manager 03:58
BUILTIN-FX-FORMAT.md is now Approved: yes (planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md, read the manager notes). Dependencies run in this order: 3499uc EQ -> ud dynamics -> ue delay/reverb/chorus -> uf saturation/utility -> ug automation+presets -> uh editors -> uh1 review -> ui editors 2 -> ui1 review -> uj QA. Proceed.
