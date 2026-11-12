# PERF-export-picture-stream-cache-remux (3514na)

Agent: claude-opus
Result: done
Date: 2026-11-11

Journey status: no journey stage regressed. The Video / Music Video export journey gets faster for sound-only changes
(picture reused, nothing re-encoded); every output is frame- and sample-identical to today's single pass (decoded MD5s).

## What and why
ADR-004 decision 1: a level-4 **picture stream** node. The finished picture is encoded picture-only, kept as
`picture_<pictureKey>.mp4|.mov` in the render cache (`dirs.cache`, so protected jobs use their private folder), and the
deliverable is a `-c copy` mux of it with the rendered mix. A later export whose picture key matches (sound-only change,
or same-family container) skips lanes, compose and encode and only remuxes.

Touched modules: `src/main/render.ts` (renderBatch final stage, describeBatch, pruneRenderCache), new `src/main/pictureKey.ts`
(pure key helpers; render.ts can't be loaded by the test runner), `src/shared/estimate.ts` (strategy + reason, picture item in
batchSpace, remux/picture finalize time and detail), `src/main/estimate.ts` (one line: `...exportStrategy(w)` into each batch).

### Rules implemented (safest option everywhere)
- On only for MP4/MOV outputs that are not equal-part splits; off for the in-app benchmark (it times real encodes), off for protected
  content without a private folder, off with `MM_PICTURE_STREAM=0` (today's path; used by the parity check).
- Single scene: picture-only `composeArgs` (same graph, encoder, `-t`, container args as today, no audio) → `.part` → exact frame
  count (`videoFrames`) → rename → mux → today's `validate()`.
- Multi-scene: only when overlays or a range force the final encode (that encode becomes the picture stream); joined-scene copy and
  equal parts keep today's path.
- Any problem (wrong frame count, mux or validation failure, unreadable cached picture) ⇒ picture removed, today's single pass runs.
  Hardware-encoder failure keeps today's CPU retry (the key carries the encoder, so the CPU retry has its own picture).
- Key (`PICTURE_VERSION = 1`): mode, scene key (single) or composite cache names (multi), overlays key, cut, frames, fps, size,
  video codec, container family (mp4/mov/m4v = one family), encoder tag (codec args without thread counts / GPU index), quality,
  HDR10 metadata. No audio input at all. Existing segment/scene/join keys unchanged.
- Overlays key: their graph + inputs with the run's work folder taken out, every file they wrote in the work folder by content
  (text lists normalised), every other file by size + mtime; anything unreadable makes the key unique (a miss, never a wrong hit).
- Cache cap: picture streams are evicted before segments and scenes (`evictionOrder`).

### Planner (cp4)
`ExportEstimate.batches[i]` now has `strategy` ('copy' | 'remux' | 'full') and `reason`:
- remux: "The picture is unchanged: it is reused and only the sound is added, nothing is re-encoded." (cached picture stream)
- copy: "Every scene is already rendered: they are joined and copied, nothing is re-encoded." (multi-scene, all composites cached, no overlays/range/parts — today's existing stream-copy path)
- full: "The picture is new or changed, so the video is rendered."
`describeBatch` looks for the same picture file name the export would use (shared `pictureFileOf`); with a cached picture the workload
has no compose and a copy finalize. Overlay projects are planned 'full' (their key needs the drawn overlay images, which only the export
makes) — never a false 'remux'. A new picture stream is listed in the space check as cache ("Picture stream (kept for quick re-exports)", ≈ video size).
The Export window does not show the reason yet → follow-up 3514nab (+ review 3514nab1).

Codex decision (wording): the prototype's "Only the sound changed" was not used for remux, because a remux also happens when nothing
changed at all; the shipped sentence is true in both cases.

## Commits
- d3d93104 cp1 pictureKey
- 8d8375f9 cp2+cp3 picture stream + remux in renderBatch
- 890ddaa7 cp4 planner strategy + reason, batchSpace
- (final) cp5 re-measure, MAP, report, follow-ups

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/renderPictureKey.test.ts` → 6/6 pass (key changes for picture/quality/encoder/overlay/range;
  not for audio or mp4→mov→m4v; encoder tag ignores threads/GPU index; MKV/WebM no picture; eviction order; overlaysKey work-folder independent).
- `test/renderPictureStream.test.ts` (vendor ffmpeg, export's own encoder/container args) → 1/1: single pass vs picture + copy mux, decoded
  video and audio identical for "whole" (75 frames) and "overlay+range" (54 frames); remux with a new mix identical to a full pass with it (remux 38–47 ms).
- `test/renderPictureEstimate.test.ts` → 4/4 (full / remux / copy, space item, remux stages).
- Related existing: segmentContainer + codecBackends + estimate + segmentEstimatePriors → all pass (30/30 and 22/22 in the runs above).
- `npm run typecheck` → clean. Full `npm test` → tests 3756, pass 3753, fail 0, skipped 3. `npm run build` → ok. `npm run docs:map` → regenerated, `docs:map:check` current.

## In-app check (real app, isolated data under %TEMP%, fixture copied)
`node planning/app/checks/picture-stream-remux.mjs [--big]` — run 1 with `MM_PICTURE_STREAM=0` (today), run 2 same data folder, picture stream on.
Results: planning/app/shots/picture-stream-remux.json (small) and picture-stream-remux-big.json (big).
- Small (2 photo panels, 1280x720, 3 s; 2 scenes + range 0.5–5 s): 20/20 pass.
- Big (16 photo panels 4x4, 1920x1080, 20 s; 2 scenes + range 0.5–39 s = 1155 frames): 20/20 pass (third run), 19/19 in the two runs before the timing step was added.
- Every made/remuxed output: decoded video and audio MD5s equal today's path; remux writes no new or rewritten cache file; estimate says full before and remux after, for 1 scene and for 2 scenes + range.

### Before / after (wall time of the export job as seen by the harness, ms; non-QUIET PC)
Big runs listed as run 1 / run 2 / run 3.
| case | today, sound-only re-export | first picture-stream export | picture made again (warm) | remux (sound-only) |
|---|---|---|---|---|
| big, 1 scene 20 s | 5485 / 5680 / 5386 | 12713* / 17523* / 5710 | – / – / 5577 | 1319 / 1298 / 851 |
| big, 2 scenes + range 38.5 s | 8174 / 5149 / 4838 | 6956 / 7220 / 5227 | – | 1242 / 1256 / 1257 |
| small, 1 scene 3 s | 952 | 951 | 1045 | 326 |
| small, 2 scenes + range | 835 | 941 | – | 436 |
\* two of three big runs had a slow first export in the freshly started app; the third run (with a warm second "made" export added) shows
the made cost at +0.2–0.3 s over today's (5.6–5.7 s vs 5.4 s). Treat the outliers as start-up/other-lane contention (not QUIET), not as the steady cost.
Remux: about 4–6× faster end to end in the app (job overhead and the audio mix still run); the FFmpeg-level remux itself is ~40 ms.
graph-bench (planning/app/checks/render-proto) was not re-run: it is FFmpeg-only and doesn't exercise app code; the real-app check above replaces it.

## Found, not fixed (follow-up queued)
- `cleanStaleWork()` at app start-up removes every `render-*` folder under the shared `%TEMP%\montage-maker-work-dev`, so another instance
  starting (other lane's harness) can delete a running export's work folder: one big run failed with `ENOENT ...\render-3kQNn5\lane_0_0.txt`
  in today's path (picture stream off); the retry passed. → planning/queue/3514nac-FIX-work-root-shared-across-instances.md.

## Follow-ups
- 3514nab-UX-export-estimate-why-this-strategy.md (Export window shows the strategy + "?" reason, help page, shots) and its review 3514nab1-UIREVIEW-….
- 3514nac-FIX-work-root-shared-across-instances.md.

## Deviations
- `src/main/estimate.ts` (not in Owns) got one line to put `strategy`/`reason` into each batch; new pure module `src/main/pictureKey.ts` (render.ts is not loadable by the test runner).
- cp2's "2-scene fixture" MD5 test is at the FFmpeg level with the export's own argument builders plus the real-app check (render.ts itself can't run under the test runner).
- Space: the design's "if space is insufficient, plan without keeping it" is not implemented; the picture is counted in the space check instead (conservative).
- planning/design/RENDER-ARCHITECTURE.md §8 got a two-line "Built (3514na)" note (planning doc, outside Owns).
- No user-visible UI change in this task (estimate reason UI is the follow-up), so no help page/screenshots here.
