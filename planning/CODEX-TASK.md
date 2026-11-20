## STATE (updated 2026-11-20 by claude-opus)
Last commit: 2c993c629 R12b-EP2-modulation-finish-b: report, Result partial (claude-opus)
Done: cp1 (43d546d92), cp3 (397a858b0), cp2 via follow-up 3712dbb (a9e0c4272 + 66c3c7788); re-promotion verified, modulation*+pluginParamList 36/36 re-run
Next action: none, task done
Failing: none
Files in progress (uncommitted): none of this task (entry tree dirty: planning/app shots/checks, docs/HEALTH.md, journeys results; not committed)

# Task
Status: done
Output: 43d546d92, 397a858b0, 2c993c629 (cp2: a9e0c4272, 66c3c7788)
Overlap-ok: yes (1.6.12 audio/native work)
Model: opus
Agents: claude-opus
Id: R12b-EP2-modulation-finish-b
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-EP2-modulation-finish, FIX-app-command-bindings-render-loop
Owns: native/audio-service/**/modulat*, native/audio-service/**/Follower*, native/audio-service/src/Engine*, native/audio-service/src/Main.cpp, native/audio-service/src/PluginHost.cpp, native/audio-service/src/PluginHost*.h, native/audio-service/test/rt_test.cpp, src/shared/**/modulat*, src/shared/music/automationWire.ts, src/shared/music/automationControl.ts, src/main/audioPlaybackIpc.ts, src/main/plugin*.ts, src/preload/**, src/renderer/src/store/plugins.ts, src/renderer/**/music/**/modulat*, src/renderer/src/components/music/PluginSlotSettings.tsx, test/**/modulat*, test/**/pluginParam*, docs/help/music/modulation*, planning/app/checks/mixer-modulation*.mjs, planning/reports/R12b-EP2-modulation-finish-b.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; src/shared/automation/** (automation API exposure needs the SECREVIEW); GPL SDKs
Patent: none known
Tests: npm run typecheck; test/modulation*.test.ts; npm run test:native + RT soak (test-rt) when native/ changes; full npm test + npm run build before the last commit

# Goal
Rest of EP-2 after planning/reports/R12b-EP2-modulation-finish.md (original text: planning/roadmap/tasks/R12b-EP2-modulation-finish-original.md).
Done there: cp1 plugin parameter picking in the shared option list + Base control (883c48599), cp3 arrangement overlay + chip (code + tests).

## Checkpoints
1. Host parameter list (feeds BOTH the slot's "Automate <parameter>" menu and the Modulate picker; `PluginParamLookup` in
   src/shared/music/modulation.ts and `automateSlotEntries(params)` already take it): when a hosted slot is loaded the plugin
   host reports its parameters (stable id + name) once; main validates and bounds them (at most 4096 per slot, names trimmed,
   control characters removed, at most 64 characters; anything else dropped) before the renderer store keeps them per
   (track, slot). This is plugin-controlled data crossing a process boundary: write the design first and consult
   senior-engineer (sonnet) once. Done when a unit test feeds a hostile list (huge, duplicate ids, control chars) through the
   validator, and the stub-plugin path lists "Gain" by name in both menus (harness or main-process test).
2. Audio follower in the engine (= parent cp2): a follower reads the source track's level in the engine (control-rate
   envelope, attack/release, on the audio thread with no lock, allocation or IPC wait; pre-allocated per track) and drives
   its targets with the same combine rule (centre + depth * response). Only this source runs in the engine; every other
   source keeps the control-plane fold. Done when rt_test has a follower fixture (sidechain-like duck measured in dB, block
   sizes 64/128/333/480 identical), test:rt passes at 0/1/3 workers, offline render = real-time render, and the dialog
   offers Follower (help "Limits" updated).
3. Overlay shots (= parent cp3 evidence): `hw.ps1 check planning/app/checks/mixer-modulation-overlay.mjs` passAll at
   1366x768 and 1440x900 (7 themes each); read the shots, fix what is unreadable in any theme, copy one into
   docs/help/music/images/ (npm run help:shot) and reference it in docs/help/music/modulation.md.

## Manager decisions (carried over)
- LFO/envelope/step/MIDI stay on the control plane (`applyModulation`); only the follower runs in the engine.
- Combine rule clamp(lo, hi, centre + sum depth * response(out)); switching modulation off gives the automation back exactly.
- Point budget 16384 per lane / 131072 total; past song end + 2 s the last value holds.
- `music.modulation` stays HELD from the automation API until the SECREVIEW passes.
- (claude-opus 2026-11-15) The overlay is drawn from `modulationOverlays` (the same applyModulation fold), dashed in --text,
  chip "Modulated by <names>" in the lane header; the lane's own points stay editable.
- (claude-opus 2026-11-15) Without a host list, the Modulate picker lists plugin parameters that already have a lane or an
  assignment as "Parameter <id>" (never invents names).
