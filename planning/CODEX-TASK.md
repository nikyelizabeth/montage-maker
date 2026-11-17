## STATE (updated 2026-11-17 by claude-opus)
Last commit: R14xb-note-repeat-rt engine-clock note repeat (claude-opus)
Done: NoteRepeat.h (Cell + Repeater), SourceHost::dispatch repeat hook, Main.cpp noteRepeatSet (protocol 42, no bump), native tests, report, lane B follow-up queue-b/R14xbb
Next action: none (task done); TS wiring is R14xbb (lane B)
Failing: none (npm test 5768/5758/0 fail/10 skip; test:native 128/126/0/2)
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: R14xb-note-repeat-rt
Release: 1.6.14
Lane: A
Size: small
Depends: R14x-synced-preview-and-note-repeat
Owns: native/audio-service/
Must-not-touch: src/renderer/, package-lock.json
Patent: none known (held-note musical retrigger; pre-2010 sampler convention)
Tests: npm run typecheck; npm run test:native (affected target only while working); full npm test + test:native before last commit

## Goal
Honour Labs Note repeat on the real-time audio/MIDI path so held pad/key repeats have engine-clock timing (lane B ships host-timer control-plane scheduling only).

## Checkpoints
1. Read `src/shared/music/noteRepeat.ts` + `src/renderer/src/store/noteRepeat.ts`. Engine accepts the same rate/swing/gate/velocity-follow settings (or a compact IPC snapshot) without waiting on renderer/disk/locks.
2. While a note is held with Labs `labs.noteRepeat` enabled, repeats fire from the audio/MIDI service clock; note-off cancels cleanly; video-only projects still never start the audio service.
3. 16-levels filter amount (0..1) can optionally drive an existing instrument filter/CC path if already present â€” otherwise leave filter as control-plane metadata and document.
4. Targeted native/service tests; report in `planning/reports/R14xb-note-repeat-rt.md`.

## Manager decisions
- Prefer extending the existing screen-note / MIDI input path over a new protocol number unless required.
- Do not weaken RT rules: no IPC/disk/locks on the audio thread.
