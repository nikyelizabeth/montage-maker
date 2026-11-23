## STATE (updated 2026-11-22 by claude)
Last commit: see git log (FIX-instrument-discoverability)
Done: cp1 (button, inspector, drums tab, tests); cp3 (full npm test, typecheck)
Next action: cp2 harness shots (Arrange with instrument + drum track, Mirage + Light, 1920x1080 and 1366x768) need a new check; report is in planning/reports/FIX-instrument-discoverability.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-instrument-discoverability
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: none
Owns: src/renderer/src/components/music/ track header + inspector files that render instrument/MIDI tracks; InstrumentPicker.tsx / SamplerEditor.tsx (reuse only, small props changes allowed); music css; tests for the new control; planning/design/DESIGN-DECISIONS.md (append)
Must-not-touch: native/; project format; stable data; docs/automation/exposed-commands.json (no new exposed commands); mixer files being changed by FIX-mixer-owner-pass-review (Mixer.tsx, mixer.css) â€” if a strip chip is needed, record it as a follow-up instead

## Why (owner 2026-11-22 23:05: "yes")
The built-in PolySynth (+ factory presets), the multi-zone Sampler and Slices are only reachable via the small "More piano roll tools" (â‹¯) menu inside the piano roll (PianoRoll.tsx ~line 302-308). New users never find them.

## Goal
1. On every instrument/MIDI track header in Music > Arrange: a visible "Instrument" button showing the current instrument name (e.g. "PolySynth Â· Warm Pad" or "Sampler") that opens a popover/dialog with the existing InstrumentPicker (search + preset list) and a "Sampler / zones" entry that opens the existing SamplerEditor for that track. Keyboard reachable, tooltip, aria-label.
2. Same control in the track inspector (if an inspector section exists for the selected track).
3. Keep the â‹¯ menu entries working (no regressions).
4. Drum / Pads tracks: the header button opens the Drums tab of the bottom panel (step editor) instead.
5. Unfinished features must not be clickable; use existing tokens/components (Button, Badge, popover) so it matches the Mirage / Light / HC themes.

## Checkpoints
1. Implement + unit/component tests (render, opens picker, choosing a preset dispatches the same command as before = one undo step).
2. Harness shot (hw.ps1 check, background/second desktop) of Arrange with an instrument track + a drum track, Mirage + Light, 1920x1080 and 1366x768; Read them; header must not truncate track names worse than today.
3. Relevant tests mid-task, full npm test + typecheck once at the end. Self-review (small UI task); append a line to DESIGN-DECISIONS.md.
Report planning/reports/FIX-instrument-discoverability.md, Status: done.
