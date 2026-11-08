# Task (original text, saved before the split)

Status: ready
Model: haiku
Id: MX-1b
Release: 1.6.8
Lane: A
Size: small
Depends: MX-1
Owns: src/renderer (mixer strip/fader/knob components), src/shared (mixer model), native/audio-service only for input trim gain stage, test/, docs/help
Must-not-touch: native/third_party

## Goal
1.6.8 part of planning/roadmap/ADDENDUM-MIXER-UX-2026-11-07.txt: fader feel, multi-strip relative moves, input trim, touch/pen.

## Checkpoints
1. Fader taper/scale/readout/modifiers/coalesced undo/arrow nudge. Done when: unit tests for taper mapping (unity, max, -inf), one undo per drag, modifier behaviour.
2. Multi-strip relative moves + temporary group suspend. Done when: tests move 3 selected faders keeping offsets, clamped at limits.
3. Input trim per strip (pre-inserts, +/-24 dB), real-time safe, saved with project. Done when: native/offline parity test shows trim applied before inserts.
4. Touch/pen/multi-touch fader drag with grab threshold. Done when: renderer tests with synthetic pointer events (touch + pen, two pointers).
6. Polish (owner 01:41 PT): max-peak readout + clip counter (click reset), strip lock, strip notes (encrypted in protected profiles), pin master/chosen strips, screen-reader names/values/clip live region. Done when: renderer tests per item + an accessibility check of the mixer.
5. In-app check 1280x800 + 4K, keyboard; help page; report planning/reports/MX-1b.md, Status: done.
