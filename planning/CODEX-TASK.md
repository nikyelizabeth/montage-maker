## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (1.6.8 DAW: DAW-D6b ...)
Done: DAW-D6b checkpoints 1-5
Next action: none for this task; next queue task.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-D6b
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D6 (checkpoint 1 done: src/shared/music/noteTransforms.ts, test/noteTransforms.test.ts)
Owns: src/renderer/src/** (piano roll transform panel and its wiring only), src/shared/music/noteTransforms.ts, src/shared/music/model.ts (only if a command must change), test/noteTransforms.test.ts, test/pianoRoll.test.ts (only additions), docs/help/music/**, docs/CHECKLIST.md, docs/HANDOFF.md, planning/CODEX-TASK.md (STATE), planning/reports/DAW-D6b.md, planning/CODEX-LOG.md
Must-not-touch: stable install paths, watcher/release scripts, PAUSE, queue/, queue-b/, merge-b/, AGENT-* files
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/noteTransforms.test.ts test/pianoRoll.test.ts; full npm test + npm run build once before the final commit

## Goal
Remainder of DAW-D6 (quantize, humanize, swing and groove). Checkpoint 1 (pure, deterministic engine with fixtures) is done. Remaining acceptance: expose the transforms in the piano roll with preview and ONE undo, and ship them honestly.

## Remaining checkpoints
1. Piano roll transform panel (behind the existing `musicStudio` gate, same as the piano roll): choose transform (quantize / humanize / swing / groove), grid, strength/amount, seed for humanize. Live preview from `transformNotes` (pure, no mutation); Apply dispatches `transformMidiCommand` once; Cancel discards the preview. Selection-aware (selected notes only, all when none selected). Labels/shortcuts follow docs/spec/ux-guidelines.md and reuse shared controls; no inert controls.
2. Controller alignment decision: state in the report whether MIDI controllers (`clip.events`) must move with transformed notes. Default (safest): leave controllers untouched and say so; do not invent a behaviour silently.
3. Real checks: typecheck + the two test files; one in-app harness check (planning/app/checks, via `planning/hw.ps1 check ...`) that Apply then Undo restores the notes exactly and that a seed repeats. Use isolated TEMP data only.
4. Help: add the transform section to the piano roll help page (docs/help/music) with a truthful tutorial and a real screenshot via `npm run help:shot`.
5. Final: full npm test + npm run build once, docs:map regenerated, CHECKLIST/HANDOFF updated, report planning/reports/DAW-D6b.md with verbatim counts, CODEX-LOG line, commit subject `1.6.8 DAW: DAW-D6b ... (Claude)`.

## Done when
Acceptance clauses from the parent DAW-D6 goal (seed repeatability, no negative/invalid lengths, controller decision, apply/undo fixtures) are proven with real output. Do not mark DAW-D6 complete in the feature matrix until checkpoints 1-5 are done.
