# MX5-strip-inserts-sends-gr report

Agent: claude
Result: partial (checkpoint 0 done; the MX-5 remainder is split into queued follow-ups)
Release: 1.6.10 (ADDENDUM-AUDIO-MIXER-2026-11-06 MX-5)
Lane: A (montage-maker-dev, develop)

## Journey status
Not a journey change. Mixer strip behaviour is unchanged in this commit.

## What was done
- `src/shared/music/stereoWidth.ts`: pure reference maths for per-channel stereo width (mid/side scale, 0..2, default 1) and polarity, plus `widthProblem` validation. Not yet part of the project model or the native engine.
- `test/stereoWidth.test.ts`: 6 fixture tests (unity, mono fold, width 2, mono source unchanged, polarity before width, buffers, validation).

## Findings from reading the code (what MX-5 already has)
- Phase invert already exists: `MusicTrack.invert`, `polaritySign` (src/shared/music/mixer.ts), RtEngine `invert`, and a mixer button (Mixer.tsx `mixer-invert`).
- The insert chain (C8) exists in shared/audioInserts.ts. `InsertStrip.tsx` (add, bypass, move, remove, params, presets) is complete but NOT mounted anywhere. The mixer strip only shows read-only insert chips (`stripChips`).
- The send and insert slots in `Strip.tsx` (`SlotList`) are disabled placeholders ("arrives with the audio engine").
- Compressor gain reduction is already computed: native/audio-service/src/Dsp.h `grDb` atomic ("for the insert strip"). Nothing reads it yet.
- Stereo width does not exist anywhere (model, native, UI).
- The addendum says "Queue file 3587" for MX-5, but 3587 is taken by ST4-ableton-link. Not a blocker; the follow-ups use their own ids.

## Why the rest is split
- Stereo width changes the project format (new `width` field on the track) → G4 gate, manager approval. Native DSP is on the audio thread → Sonnet, senior-engineer design review. Parked in `planning/queue-gated/MX5b-strip-stereo-width-model-native.md`.
- Gain-reduction meters need native status plumbing (audio-side) → Sonnet. `planning/queue/MX5a-strip-gain-reduction-meters.md`.
- Insert and send slots on the strip are mockup-matching UI on a dense, fixed-layout strip → Opus, with the mandatory UI review. `planning/queue/MX5c-strip-insert-send-slots-ui.md` and `planning/queue/MX5c1-UIREVIEW-MX5c-strip-insert-send-slots-ui.md`.
- Automation of width and polarity: not started; depends on how the automation lanes handle per-track parameters (decided in MX5b checkpoint 4).

## Commits
- See the commit for this report (subject `1.6.10 mixer: MX5-strip-inserts-sends-gr ... (Claude)`).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/stereoWidth.test.ts`
  ```
  ✔ width 100 % (1) is unity, and a width of 0 folds to mono on the mid
  ✔ width 2 doubles the side and keeps the mid
  ✔ a mono source (L = R) is unchanged at every width
  ✔ polarity inverts both channels, before the width scale
  ✔ buffers match the per-frame maths and leave the inputs untouched
  ✔ width validation refuses out-of-range and non-finite values
  ℹ tests 6  ℹ pass 6  ℹ fail 0
  ```
- `npm run typecheck`: `tsc --noEmit` completed with no errors printed.
- Not run: full `npm test`, `npm run build`, native tests, in-app harness. Not needed for this checkpoint (no UI, no native, no format change). They are required in the follow-ups.

## In-app checks and screenshots
None. No UI changed.

## Deviations
- The CLAUDE.md "HANDOFF/CHECKLIST" update was not made: this task is not a Phase D stage step.
- The working tree had many pre-existing uncommitted planning files (manager/runner changes). They were NOT committed. Only the files listed under "Commits" were staged.

## Follow-ups
- `planning/queue/MX5a-strip-gain-reduction-meters.md` (Sonnet)
- `planning/queue/MX5c-strip-insert-send-slots-ui.md` (Opus) and `planning/queue/MX5c1-UIREVIEW-MX5c-strip-insert-send-slots-ui.md` (Opus review)
- `planning/queue-gated/MX5b-strip-stereo-width-model-native.md` (Sonnet, G4 gate: manager approval needed)

## Manager: delete
None.
