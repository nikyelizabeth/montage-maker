# TL-retime-render
Agent: Claude
Result: done

## What
- Audit: preview (`remapTime`, `sourceSpan` in `src/shared/montage/speed.ts`) and audio policy (`clipAudible`) were already ramp-aware from TL-retime-map. The export graph (`timeRemap` in `src/main/segmentGraph.ts`) still used the constant speed: that was the parity gap.
- `rampSetptsExpr(ramp)` (segmentGraph.ts) builds an FFmpeg `setpts` expression, the inverse of `rampSourceAt` (closed-form quadratic per interval, constant before the first / after the last key). `timeRemap` uses it for ramped clips (also after `reverse`).
- Cache: `REMAP_VERSION` 1 -> 2, and the segment key carries the ramp keys, so ramped clips never reuse old or different-curve segments. Protected caches are unchanged (same encrypted path).
- Audio policy (unchanged, now documented here): a ramped clip is silent, like reverse/freeze (`atempo` cannot follow a curve); constant-speed clips keep the pitch-kept `atempo` chain. Video-only projects still never start the audio service; no mix.ts/native changes.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/rampRender.test.ts`: 2 pass, 0 fail. The setpts expression, evaluated in JS for 3 curves x 61 source times, equals `rampOutputAt` within 1e-6 s.
- `test/clipSpeed.test.ts` + `test/conform.test.ts`: 12 pass, 0 fail (constant-speed graph and keys unchanged).
- `npm run typecheck`: clean.

## Not done
- Full `npm test` + `npm run build` not run (not the last A task of the stage as far as I know).
- No real FFmpeg render of a ramp fixture was run (the expression is verified by evaluation, not by ffmpeg); a harness render compare is the remaining check.
