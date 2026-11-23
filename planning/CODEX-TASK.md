## STATE (updated 2026-11-23 by claude)
Last commit: see git log (LP-captions-b)
Done: CP1 inspector + overlay component + style undo, CP2 chunk feeder with Stop clears (fixture), CP3 tests/typecheck/MAP
Next action: wire program-mix audio chunks and composite CaptionOverlay once a speech model pack is installable
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: LP-captions-b
Release: 1.8.6
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: LP-captions
Owns: src/renderer/src/components/live/ caption overlay + inspector; src/main/live/captionService.ts wiring; src/shared/live/captions.ts; test/live-captions*.test.ts; planning/reports/LP-captions-b.md
Must-not-touch: other LP-* UI files; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; OBS/libobs
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-captions*.test.ts test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; full npm test + build if last A feature of stage

# Goal
Finish LV-3 UI/wiring on top of the done core (src/shared/live/captions.ts, src/main/live/captionService.ts): caption inspector (opt-in, language, mute, hide, style) with shared components, burned-in caption overlay in the Live program, chunked audio feed into `CaptionService.feed`, Stop/lock clears.

# Checkpoints
1. Inspector + overlay using shared UI components; style edits undoable. Done when component test shows opt-in off by default, mute/hide, style round-trip.
2. Wire chunk feed + Stop/lock clear in main (no new exposed commands, no DECOY_PASS additions). Done when a fixture proves Stop clears overlay.
3. qaUi/shortcut/automation/uiSecurity tests, typecheck, MAP, commit. UIREVIEW per rules.

# Manager decisions
- Platform caption track and translation stay deferred (no new cloud accounts); burned-in only.
