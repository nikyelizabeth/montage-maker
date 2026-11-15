## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) R12b-EP2-modulation-finish cp3 overlay; before it 883c48599 cp1
Done: cp1 (shared, host list missing), cp3 code + tests (shots blocked by develop crash). Task closed partial.
Next action: none here - queue/3712da1 (FIX app bindings render loop, critical) then queue/3712db (host param list, engine follower, overlay shots)
Failing: full suite: checkRegistry flags untracked lane B planning/app/checks/_tmp-reach19-diag.mjs (not ours); harness: new music project blanks the app (React #185, from lane B 06e3de4dd) -> 3712da1
Files in progress (uncommitted): none

# Task
Status: done
Output: 883c48599, (this commit)
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-EP2-modulation-finish
Release: 1.6.12
Lane: A
Size: large
Depends: R12b-EP2-modulation
Owns: native/audio-service/**/modulat*, native/audio-service/test/rt_test.cpp, src/shared/**/modulat*, src/renderer/**/music/**/modulat*, test/**/modulat*, docs/help/music/modulation*, planning/app/checks/mixer-modulation*.mjs, planning/reports/R12b-EP2-modulation-finish.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; src/shared/automation/** (automation API exposure needs the SECREVIEW); GPL SDKs
Patent: none known
Tests: npm run typecheck; test/modulation*.test.ts; npm run test:native + RT soak (test-rt) when native/ changes; full npm test + npm run build before the last commit

# Goal
Finish EP-2 (parent report planning/reports/R12b-EP2-modulation.md, "Not done"): the two sources and pickers the parent left out, plus modulation visible in the arrangement.

## Checkpoints
1. Plugin parameter picking: the Modulate picker lists a hosted plugin's parameters by name (the same parameter list the plugin automation lanes use), with a Base (0..100 %) control for the centre. Done when a unit test assigns a plugin parameter through the option list and test/modulationEngine shows the lane on the slot position with that parameter id.
2. Audio follower (engine side): a follower reads the source track's level in the engine (control-rate envelope, attack/release, on the audio thread with no lock, allocation or IPC wait; pre-allocated per track) and drives its targets in the same combine rule (centre + depth * response). Only this source runs in the engine; every other source keeps the control-plane fold. Done when rt_test has a follower fixture (sidechain-like duck measured in dB, block sizes 64/128/333/480 identical), test:rt passes at 0/1/3 workers, offline render = real-time render, and the dialog offers Follower.
3. Arrangement: a modulated parameter's automation lane shows the modulated curve as a read-only overlay (from the same `applyModulation` fold) with a "Modulated by <name>" chip. Done when a jsdom test renders the overlay and shots in 7 themes x 2 sizes are read.

## Manager decisions (from the parent task)
- Modulators that are functions of project time and project data (LFO, envelope, step, MIDI source) fold into ordinary automation lanes on the control plane (`applyModulation`, after `applyVcas`, at playbackSync and audio:render:start). The RT thread gets no new work for them; live = export by construction. Keep this; do not move them into the engine.
- Combine rule (one for every parameter, normalised 0..1): clamp(lo, hi, centre + sum depth * response(out)); centre = automation lane, else the parameter's own value (fader 0 dB, track pan, insert value / mix, plugin slot mix), else the assignment base. Switching modulation off gives the automation back exactly.
- Log / choice built-in parameters are written as hold points (no snapshot re-tessellation), 4x finer spacing.
- Point budget: 16384 per lane, 131072 for all modulation; past the song end + 2 s the last value holds.
- `music.modulation` stays HELD from the automation API until the SECREVIEW passes.
