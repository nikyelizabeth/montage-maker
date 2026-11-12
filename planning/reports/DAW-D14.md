# DAW-D14 report (patterns and MIDI arrangement regions), checkpoint 1

Agent: claude
Result: partial
Lane: A (develop, montage-maker-dev)

## Audit (what already existed)
- Drum patterns (D12b): `addDrumPattern`, `addDrumRow`, `setDrumStep`, `addDrumTrack`, and `drumPatternToMidiClip` (one cycle to a MIDI clip on a drum track, one undo step) in `src/shared/music/model.ts`; pure helpers in `src/shared/music/drumPattern.ts`.
- Not present before this checkpoint: repeated cycles in one clip, clip back to pattern, consolidation, repeat UI, pattern clip drag/drop in the arrangement.

## Checkpoint 1 (this commit): repeat semantics
- `drumPatternMidiNotes` takes `repeat` (1 to `DRUM_CLIP_REPEAT_MAX` = 16). The clip holds `repeat` consecutive cycles starting at `cycle`; ticks are clip-relative; note ids renumbered `n0..`.
- `drumPatternToMidiClip` takes an optional `repeat` (default 1, so D12b behaviour and saved data are unchanged). Bad values are refused through the existing try/catch with a plain reason.
- The pattern is never changed by converting it (asserted in the test).
- A tempo change does not move clip ticks (asserted in the test).

## Tests (verbatim)
Typecheck: `npm run typecheck` ran `tsc --noEmit` with no errors (exit clean).

`node --import ./test/ts-hooks.mjs --test test/drumPatternStore.test.ts test/drumPattern.test.ts`
```
✔ conversion: a MIDI clip on a drum track has the same notes and ticks as drumPatternEvents for the seed (1.5325ms)
✔ conversion refuses a non-drum track, an existing clip id, an empty pattern and a missing pattern (0.5267ms)
✔ DAW-D14 repeat: one clip holds N consecutive cycles, equal to the cycles in order; the pattern is not changed; tempo does not move ticks (0.6725ms)
ℹ tests 15
ℹ pass 15
ℹ fail 0
```

Full `npm test` and `npm run build` were NOT run: this is not the final checkpoint of the task (CLAUDE/CURRENT-RULES section 3). They run at the last checkpoint.

## Not done (remaining D14 acceptance, see follow-up)
- MIDI clip back to pattern (lossy: probability and ratchet are not recovered).
- Consolidation of adjacent pattern clips.
- Repeat control in DrumEditor and harness screenshots.
- Arrangement drag/drop of pattern clips, save/reopen and in-app evidence.
- Follow-up file: `planning/queue/3450b-DAW-D14-pattern-clips-back-consolidation-ui.md`.

## Deviations and notes
- Lane A `CODEX-TASK.md` (the runner's promotion of DAW-D14, uncommitted in the working tree) was not committed; its Status line and STATE are updated in the working copy only. The working tree was not clean on entry (runner queue deletions, planning PNGs, `Testing/`); none of those paths were committed.
- Platform/hardware: none exercised; pure logic only, no native audio path touched.
