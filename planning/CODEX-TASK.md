## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (DAW-keyboard-pads-chords-sound)
Done: cp1, cp2 (already wired in 2e8012d2), cp3 in-app record check 9/9
Next action: none, task done (report planning/reports/DAW-keyboard-pads-chords-sound.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-keyboard-pads-chords-sound
Release: 1.6.9
Lane: A
Size: medium
Depends: none
Owns: the keyboard panel pads/chord components, their MIDI-out wiring through the existing validated MIDI input path (f9m), tests
Must-not-touch: audio callback RT rules (no alloc/lock/IPC wait on the audio thread), protected-data rules, project format (preserve unknown fields)

# Goal
1.6.8 release notes: "The pads and chord buttons are shown, but their sound is not wired yet." Honest-UI rule: a control that does nothing must not look working. Wire them so they play: pads and chord buttons send note-on/off for the armed/selected instrument track through the SAME path the on-screen keyboard (KeyboardV2) uses (held-note bitmap, panic on blur/lock, velocity from pad position or the keyboard velocity setting). Strum = staggered note-ons within the chord. Scale lock / chord set from the existing keyboard panel state.

If full wiring is not safely possible in one task, first hide the pads/chords behind the musicStudio preview flag with a visible "coming soon" label (no click handlers), commit that, then do the wiring as 3465ea.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole.

## Checkpoints
1. Pads 4x3: press â†’ note-on, release â†’ note-off; keyboard focus + Enter/Space work; tests for the note events (pure function + component test).
2. Chord buttons (triad/7th/9th, strum): correct pitches for the current key/scale; tests.
3. In-app check script (planning/app/checks/) proves a recorded MIDI take contains the pad/chord notes; `npm test`, `npm run test:native`, `npm run build`. Report planning/reports/DAW-keyboard-pads-chords-sound.md; side-by-side against KeyboardV2.png (npm run fidelity:compose).
