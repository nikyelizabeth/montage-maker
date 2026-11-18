## STATE (updated 2026-11-18T17:28:00Z by cursor)
Last commit: (this checkpoint)
Done: cp1+2 code + harness script + registry (TransposeControls mounts, music.transpose, inventory, studioNav); typecheck clean; transpose 8/8; studioNav+reachability 21/21
Next action: npm run build; harness r14-transpose; help + COVERAGE; full npm test; final commit
Failing: none
Files in progress (uncommitted): none after this commit

Status: ready
Model: opus
Agents: claude-opus,cursor
Id: R14-transpose-b
Release: 1.6.16
Lane: A
Size: small
Depends: R14-transpose
Owns: src/renderer/src/components/music/TransposeControls.tsx, src/renderer/src/components/music/MusicInspector.tsx (mount only), src/renderer/src/components/music/PianoRoll.tsx (mount only), src/shared/commands.ts (one command id), docs/help/music/transpose.md, docs/help/COVERAGE.md (R14-transpose row), test/transpose*.test.ts, planning/app/checks/r14-transpose.mjs, planning/reports/R14-transpose-b.md
Must-not-touch: stable checkout/data; runner/release scripts; src/shared/music/transpose.ts semantics; polyphonic note editing
Patent: pitch correction = monophonic only (PATENT-CHECKLIST §A); whole-clip transpose only
Tests: npm run typecheck; test/transpose.test.ts; full npm test + build before last commit

# Goal
Mount Transpose in the UI using the shipped engine (src/shared/music/transpose.ts).

## Checkpoints
1. TransposeControls (shared ui components/tokens only): interval stepper (±semitones), "Fold out-of-range notes by octaves" checkbox, Apply. MIDI clip selected → transposeMidiCommand (one undo); audio clip → planAudioTranspose then the existing clip-stretch store job (store/clipStretch.ts). Refusal reasons shown inline. Done when it works on both clip kinds in the harness.
2. Register one command "Transpose…" in the command registry (Ctrl K finds it). Done when Ctrl K lists it.
3. Help page: replace "not in the app yet" with the real steps + 1-2 harness screenshots; COVERAGE row → present/tested. UI self-review vs ux-guidelines. Done when shots committed.

## Manager decisions
- Placement: Inspector group "Transpose" for audioClip and midiClip (same InspectorGroup pattern as Stretch & pitch).
