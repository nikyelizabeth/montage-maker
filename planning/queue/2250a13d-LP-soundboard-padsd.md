# Task

Status: queued
Id: LP-soundboard-padsd
Release: 1.8.6
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: LP-soundboard-padsc
Owns: src/main/ live soundboard player + MIDI input subscription; src/shared/live/soundboardRuntime.ts; src/renderer/src/components/live/SoundboardPanel.tsx and LiveWorkspace.tsx mount lines only; test/live-soundboard*.test.ts; planning/reports/LP-soundboard-padsd.md
Must-not-touch: captions/switch/graphics/guests UI files; docs/help; stable checkout/data; runner scripts
Tests: npm run typecheck; targeted live-soundboard tests; UI gate from AGENT-PROMPT item 8

# Checkpoints
1. Implement `AudioPathFacade` on the existing audio path (off the RT thread) and pass `player` + `profileId` from LiveWorkspace to SoundboardPanel. Done when a test shows a pad press reaches the facade and lock stops it.
2. Electron main MIDI input subscription calls `createMidiPadInput` (global). Done when a synthetic message through the main handler fires a pad.
3. Bind `sinksForSession` marker/replay to the live session and `applyDuckPlan` to the mixer insert API. Done when tests show both.

# Manager decisions
- Lights stay a stub. Stream Deck SDK stays out. Video-only projects never start the audio service.
