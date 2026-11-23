# Task

Status: queued
Id: MX-midi-fx-ui
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: MX-midi-fx
Owns: src/renderer MIDI FX strip/panel (new components/music/MidiFx*.tsx, one helper in store/musicEdits.ts); test/midi-fx*.test.ts(x); docs/MAP.md if regenerated; planning/reports/MX-midi-fx-ui.md
Must-not-touch: other MX-* UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; RT alloc/lock
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/midi-fx*.test.ts*; qaUi set from AGENT-PROMPT item 8; full npm test once before last commit

# Goal
UI for the MIDI FX chain already in `src/shared/music/midiFx.ts` + `setMidiFx` (done in MX-midi-fx).

# Checkpoints
1. `musicEdits.ts` helper `setTrackMidiFx` + `MidiFxPanel.tsx` (add/remove/reorder/bypass devices, per-device params) modelled on `RackPanel.tsx`; each edit one `setMidiFx` step; behind `musicStudio`. Done when a jsdom test (like test/music-racks-ui.test.tsx) shows add = one step, undo restores, bypass keeps device.
2. Mount panel on instrument/MIDI track inspector; no raw button/input, shared tokens. Done when qaUi/shortcut/automation/uiSecurity tests pass.
3. Native live emit only if needed (POD `compileMidiFxSnapshot` -> MidiQueue; no alloc/lock on audio thread; hw.ps1). Otherwise record "host-timer / planner only" honestly.
4. Full npm test, MAP regen, report, commit.

# Manager decisions
- Chain only references note-repeat; never a second arp. Pure planner stays control/test/export only.
