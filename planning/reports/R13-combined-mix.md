# R13-combined-mix — Music Video export mix (dark)

Agent: claude-opus
Result: done (checkpoints met inside Owns; the feature stays DARK, see "Not done / follow-up")
Release: 1.6.15 · Lane A · Size large

## What and why
Rendering-architecture spec section 3, step 2: in a Music Video (combined) project the audio service is the clock master, and preview and export must play the same program. Before this task, the preview already played that program: the browser mixer played the video audio, the service played the music lanes, and the picture followed the service clock (R13-transport-follower). The export, though, left the music lanes out. `render.ts` mixed only the video audio.

This task adds the export side behind a dark flag. The export sums the music lanes, rendered by the audio service, with the finished video mix. The two are aligned to the sample through `sync.videoOffsetSamples`, and nothing is normalised, limited or faded. That is the preview program, the two outputs summed at the device.

Touched modules: `src/main/renderCombinedMix.ts` (new), `src/main/render.ts` (`BatchHooks.combinedMusic`, audio stage of `renderBatch`), `docs/FLAGS.md` (one row), `test/combinedMix.test.ts` (new), `docs/MAP.md` (regenerated: +1 file in src/main and in test). No native change: the service already renders offline (`renderOffline`/`renderPull`). No RT path change, so no soak was needed.

## Checkpoints
| # | Done when | Evidence |
|---|---|---|
| 1 Preview mix path + flag | tests PASS; video-only unaffected | Preview path: the existing two-output sum with the service as master (R13-transport-follower). It needed no change, and the export reproduces it. Flag `COMBINED_EXPORT_MIX = false` with a FLAGS.md row. `combinedMusicDecision` returns `off` for a project without music lanes or with the flag off, so `combinedMusic` is never called and the service never starts. Without music the audio stage is unchanged: `videoQ === mixQ`, `videoSeal === sealMix`, `audioFile === videoMix`. Full suite green. |
| 2 Export parity smoke | fixture tolerances quoted | 44.1 kHz music with offset -22050 samples (music starts 0.5 s into the video), click at music 0.5 s: expected export sample 48000, **got 48000 (0.000 ms; tolerance 1 ms)**. Length exactly `totalOut`. Same-rate sum: **max sample error 7.45e-9, level difference 0.0000 dB (tolerance 0.5 LU)**. |

## Design (senior-engineer consulted once, before code)
- **Sum after the video master, not before `masterFilters`.** This reproduces the preview's two independently mastered outputs. Normalisation and the limiter act on the video mix only, the same as in preview. Reviewer verdict: correct.
- **Applied review findings:**
  - no de-click fade on the music (the preview has none);
  - the output is exactly `round(range seconds × 48000)` samples, so the video and music inputs are each `apad`+`atrim`'d to the frame-exact range;
  - an exact sum via `amerge` + `pan` (no `amix` normalisation, works on every FFmpeg build);
  - the lead pad is `adelay=NS:all=1` at 48 kHz;
  - clipping only warns;
  - the music file is removed in `finally`, also on failure;
  - a sealed export refuses a plain music render (`sealed` must match) and removes that file;
  - when music is present but nothing can render it (flag on, no hook, or a generated variation batch b>0), the export warns instead of dropping the music silently;
  - the hook contract carries an `AbortSignal`, progress and a thrown Error message.
- **Equal parts:** the combined sum is f32 like the split mix, and each part's samples are encoded as before. Sealed lossy/lossless/plain-encoded cases mirror `mix.ts` `encodeMix`.
- **Not applied, with reasons:**
  - `recipeHash`/cache key: the export audio is mixed fresh in every run (no audio cache), the picture-stream cache key covers only the picture, and the flag is a compile-time constant, so a stale mix cannot be reused.
  - Free-space check for the f32 intermediate (≈23 MB/min): it belongs in the hook wiring follow-up together with the music render size.
  - Asking the service to render at 48 kHz: the service renders at the section rate. The click test shows the resample adds no offset (0 samples).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/combinedMix.test.ts` -> `tests 9 / pass 9 / fail 0`
  - `music click: expected sample 48000, got 48000 (0.000 ms)`
  - `sum: max sample error 7.45e-9, level difference 0.0000 dB`
- `npm run typecheck` -> clean (`tsc --noEmit`, no output).
- `npm run docs:map:check` -> stale after the new files; `npm run docs:map` regenerated (only the file counts and digest changed).
- Full `npm test` (once, before this commit) -> `tests 5950 / pass 5940 / fail 0 / cancelled 0 / skipped 10`.
- `npm run build` -> ok (main/preload/renderer built).
- `npm run test:native` / RT soak: not run (no native or RT change).

## Not done / follow-up (written here: planning/queue is Must-not-touch for this task)
Proposed task **R13-combined-mix-wire** (lane A, opus, medium; Owns `src/main/jobs.ts` (render hooks only), `src/main/audioPlaybackIpc.ts` / `audioRender.ts` (export render entry), `src/main/renderCombinedMix.ts`, help page + COVERAGE). Steps:
1. Supply `BatchHooks.combinedMusic` from the export queue. It should run the service offline render (`AudioRenderJobs` path: instruments/sampler attach, plugin bypass warnings) for `{startSample, lengthSamples}` at the section rate into the job's work folder, or into a sealed scratch NUT when `sealed`. Add a free-space check for the music render plus the f32 intermediate.
2. **Protected music lanes (biggest open risk, reviewer):** write down how the service reads protected music sources during an export (staging vs keyring; strict vault mode). The service gets samples, never keys. Settle this before the flag goes on.
3. In-app export parity check on the null device: a Music Video project with a click lane, preview vs export offset ≤ 1 ms and loudness ≤ 0.5 LU. Then turn `COMBINED_EXPORT_MIX` on.
4. Help: Music Video export includes the music lanes (`docs/help/...` + COVERAGE + harness shot of the export report). Enable `exportGoals.videoAudioOnly` honesty only if relevant.

## Decisions
- Music is mixed only into batch 0, the edited timeline. Generated variations (b>0) were not placed against the music, so the export warns there.
- A surround music master is folded to stereo by `aformat` in the combine step (video exports are stereo today). This is noted for the layout-registry work.

## UI self-review
No UI change.

## Manager: delete
none
