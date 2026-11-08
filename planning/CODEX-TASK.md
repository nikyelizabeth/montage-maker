## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (DAW-D14b cp1+cp2)
Done: cp1 midiClipToDrumPattern, cp2 consolidateDrumClips (clips carry drumPatternId/drumCycle/drumRepeat link fields)
Next action: cp3 repeat control in DrumEditor.tsx, then cp4 arrangement drag check, cp5 final checks/report/log.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: DAW-D14b
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D14 (cp1 repeat semantics, committed)
Owns: src/shared/music/drumPattern.ts, src/shared/music/model.ts, test/drumPatternStore.test.ts, test/drumPattern.test.ts, src/renderer/src/components/music/DrumEditor.tsx, planning/reports/DAW-D14b.md
Must-not-touch: src/main (no IPC change), audio service/native code, video timeline, stable data paths, watcher/release scripts

# Goal
Follow-up of DAW-D14 (patterns and MIDI arrangement regions). Remaining acceptance for D14: a MIDI clip made from a pattern can come back to a pattern, repeated pattern clips consolidate, and the user can place and repeat pattern clips in the arrangement. Pattern to clip to arrangement and back, repeat/consolidation semantics, drag/drop, tempo/time signatures, no source mutation.

## Checkpoints
1. Clip back to pattern (pure, `drumPattern.ts` + `model.ts`): a new command `midiClipToDrumPattern` reads a MIDI clip on a drum track whose notes sit on the step grid of an existing pattern (same length/stepTicks, same pitches as rows) and sets those steps on. Off-grid notes, unknown pitches or a length mismatch are refused with a plain reason and nothing changes. Done when: a pattern converted to a clip (repeat 1) and read back gives the same on/velocity steps; probability and ratchet are NOT recovered (documented in the report); test in `test/drumPatternStore.test.ts`.
2. Consolidation (pure): `consolidateDrumClips` merges adjacent clips on the same drum track that were made from the same pattern and contiguous cycles into one clip (one undo step). Done when: 2 adjacent repeat-1 clips become one clip with the same notes in order; a gap or a different pattern stays two clips; undo label "Consolidate drum clips".
3. UI (DrumEditor.tsx, shared controls only): a repeat count control (1 to 16) next to "Convert drum pattern to MIDI clip"; the same undo name. Done when: unit test on command labels passes and one harness check (planning/app/checks) shows the control at 100% and 150% scale, light and mirage theme. No raw colours/sizes; use docs/design-system tokens.
4. Arrangement drag/drop of a pattern clip uses the existing `moveClip`/`duplicateClip` path. Done when: a drag moves the clip on the timeline grid and the clip keeps its pattern link (no source mutation). Record platform/hardware limits.
5. Final: `npm run typecheck`, the drum tests, full `npm test` and `npm run build` once; help page for drum patterns updated if the repeat control is user-visible (docs/help); write planning/reports/DAW-D14b.md; CODEX-LOG line.

## Manager decisions (made by the D14 agent, 2026-11-08)
- Repeat cap is 16 cycles per clip (`DRUM_CLIP_REPEAT_MAX`); 0, >16 and non-integers are refused.
- Clip ticks are relative to the clip start and independent of tempo: a tempo change never moves a pattern clip (verified in D14 cp1).
- Back-conversion is lossy by design (MIDI carries no probability or ratchet): say so in the UI and report; never invent values.
- The pattern is the source: converting or reading back never changes the source pattern unless the user runs `setDrumStep` explicitly.
