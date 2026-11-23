# Task

Status: ready
Id: LP-soundboard-padsb
Release: 1.8.6
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: LP-soundboard-pads
Owns: src/shared/live/soundboard.ts; src/main/ live soundboard playback + MIDI/HID pad adapter + local lights adapter; src/renderer/src/components/live/SoundboardPanel.tsx and LiveWorkspace.tsx mount lines only; test/live-soundboard*.test.ts test/live-macro-pads*.test.ts test/live-lights*.test.ts; planning/reports/LP-soundboard-padsb.md
Must-not-touch: captions/switch/graphics/guests/replay UI files; docs/help; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; vendor SDKs without licence row
Tests: npm run typecheck; targeted live-soundboard tests; UI gate from AGENT-PROMPT item 8; real devices only with OWNER-PRESENT dated today (else untested)

# Goal
Finish what LP-soundboard-pads left: wire the pure module (src/shared/live/soundboard.ts) to real effects.

# Checkpoints
1. Pad playback in main/renderer through the existing audio path; RT thread never waits on IPC/disk. Done when a test shows start/stop effects reach a fake player and Stop live stops all.
2. Persist the pad set (validatePadSet on load) and wire mute/marker/replay effects in LiveWorkspace. Done when tests cover each effect.
3. MIDI adapter reusing the existing MIDI-learn (global triggers); HID usage ids documented. Done when synthetic MIDI events fire pads.
4. Duck: map `PadSet.duck` to the mixer's existing sidechain key routing (no new duck stack). Done when a test shows the keyed compressor is configured.
5. Lights adapter (opt-in, local) behind `LightsAdapter`; if no safe local protocol is available, keep the stub and add a DEFERRED-FEATURES row.

# Manager decisions
- Elgato Stream Deck SDK stays out unless a redistribution review allows it; generic hotkey/MIDI/HID is the supported path.
- No purchases; no hardware settings changed.
