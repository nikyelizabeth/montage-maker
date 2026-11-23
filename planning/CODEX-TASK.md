## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (LP-soundboard-padsc)
Done: 1-4 (contract level: store, facade player, MIDI input router, session sinks, duck apply)
Next action: follow-up 2250a13d binds the real audio-path facade, the Electron MIDI subscription and the mixer addInsert to these ports.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: LP-soundboard-padsc
Release: 1.8.6
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: LP-soundboard-padsb
Owns: src/shared/live/soundboardRuntime.ts; src/main/ live soundboard player + MIDI input subscription; src/renderer/src/components/live/SoundboardPanel.tsx and LiveWorkspace.tsx mount lines only; test/live-soundboard*.test.ts; planning/reports/LP-soundboard-padsc.md
Must-not-touch: captions/switch/graphics/guests UI files; docs/help; stable checkout/data; runner scripts
Tests: npm run typecheck; targeted live-soundboard tests; UI gate from AGENT-PROMPT item 8

# Checkpoints
1. Bind `PadStore` to a profile-scoped store in SoundboardPanel (validatePadSet on load). Done when a component/unit test reloads the saved set.
2. Real `SoundPlayer` via the existing audio path (off the RT thread). Done when a test shows start/stop reach the audio-path facade and Stop live/lock stops all.
3. Main-process MIDI input -> `midiBytesToPadEvent` (global triggers). Done when a synthetic message from the main handler fires a pad.
4. Marker/replay sinks bound to the live session; apply `duckInsertPlan` to the bed's mixer track. Done when tests show both.

# Manager decisions
- Lights stay a stub (DEFERRED-FEATURES row exists). Stream Deck SDK stays out.
