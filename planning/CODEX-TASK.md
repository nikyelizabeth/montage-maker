## STATE (updated 2026-11-13T10:30 by claude-opus)
Last commit: (cp1 commit, see git log) FEATURE-builtin-fx-automation-presets cp1
Done: cp1 (insertParam/insertMix lanes by insert id + key, lane 0..1 mapped via paramToNorm/normToParam, orphans kept, snapshot/wire kinds)
Next action: cp2 native: Main.cpp parse insertMix/insertParam wire lanes (pos 0..5, param 0..31), RtEngine resolve + per-64-frame override of Chain params (needs a small Dsp.h Chain::process hook), mm_rt_test fixture EQ gain 0->+12 dB offline == RT
Failing: none (until cp2 lands the service refuses a snapshot containing insert lanes; no UI creates them before 3589h)
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FEATURE-builtin-fx-automation-presets
Release: 1.6.11
Lane: A
Size: medium
Depends: NATIVE-builtin-fx-live-and-export-wiring, ARCH-builtin-fx-format-v2-g4 (and `Approved: yes` in planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md)
Owns: src/shared/music/automation.ts, src/shared/music/automationSnapshot.ts, src/shared/music/automationLane.ts, src/shared/audioInserts.ts (preset save/load helpers), src/main/ (user preset files under the profile data folder), native/audio-service/src/RtEngine.h (automation lane kind for built-in params), native/audio-service/src/Main.cpp (lane parsing only), test/
Must-not-touch: plugin automation behaviour (`pluginParam`/`pluginMix` stay identical), renderer UI beyond the existing automation lane picker entries, native/third_party
Tests: typecheck; automation + automationSnapshot + insert tests; `npm run test:native` via planning/hw.ps1 test-native (mm_rt_test automation fixtures); full npm test + build before the last commit

## Goal
Every built-in effect parameter (and its dry/wet and bypass) is an automatable slot, and users can save their own presets.

## Checkpoints
1. Automation addressing per the approved format note: new lane kinds (e.g. `insertParam`, `insertMix`) addressed by insert id + param key (stable when inserts are reordered). Values normalised 0..1 in the lane and mapped through the shared `INSERT_PARAMS` range (log mapping for Hz/ms params). Done when: tests show (a) a lane survives moving its insert to another slot, (b) deleting the insert keeps the lane as an orphan that can be removed (no silent data loss), (c) plugin lanes are unchanged.
2. Engine: the automation snapshot drives built-in params with per-block (<= 64 frames) ramping, no allocation, offline == RT. Done when: a native fixture automates EQ band gain 0 -> +12 dB over 1 s and offline/RT renders are bit-identical; touch/latch/write modes behave as for volume (reuse the existing write path).
3. User presets: save / rename / delete user presets per effect type in the profile data folder (encrypted profiles: stored like other profile settings, never in plain files outside the profile), factory presets read-only, import/export of a single `montage-insert-preset` JSON with validation (`insertProblem` rules; refuse unknown/out-of-range, never clamp). Done when: tests cover save -> reload -> apply identical, bad file refused with a message, protected profile path used when the profile is protected.
4. Report planning/reports/FEATURE-builtin-fx-automation-presets.md, Status: done. (UI for presets/automation picking is in 3589h.)

## Rules
Security: preset files are untrusted input (validate size <= 64 KB, schema, ranges). Protected profiles: never write preset data unencrypted outside the profile store. Golden/parity tests never weakened.

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- Address by insert id + param key, not slot index, so reordering never moves automation onto the wrong effect.
- Orphaned lanes are kept and shown, never silently deleted (keep data over delete).

## Manager 03:58
BUILTIN-FX-FORMAT.md is now Approved: yes (planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md, read the manager notes). Dependencies run in this order: 3499uc EQ -> ud dynamics -> ue delay/reverb/chorus -> uf saturation/utility -> ug automation+presets -> uh editors -> uh1 review -> ui editors 2 -> ui1 review -> uj QA. Proceed.
