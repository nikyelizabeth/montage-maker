# Design notes: AI Enhance (video, photo, audio) — later phase, not started

Status: product owner's requirements, 2026-11-01. Planned after the AI assistant (reuses its local model runtime and model manager). Full design + senior review before building.

## Features
Video/photo: upscaling, frame interpolation (smooth slow motion, fps conversion), denoise/low-light, auto colour/exposure matching, smart reframe (subject tracking for panels), background removal/cutouts, stabilisation (FFmpeg). Audio: noise removal, voice isolation, stem separation, de-reverb, beat detection, clean-up presets.

## Where it applies
1. **Per source (non-destructive):** enhanced copies kept beside originals like preview copies; switch original/enhanced per clip; originals never changed. Clip inspector "Enhance", batch in Library and Convert, audio clean-up in the Mixer. The AI assistant can request it.
2. **In the export dialog (product owner):**
   - **Enhance sources used in this export:** enhances only the clips/photos/audio the export actually uses, with the chosen enhancements, as part of the export job; results are cached as enhanced copies so the next export reuses them.
   - **Final output enhancement:** applied to the finished montage: upscale the output (e.g. 1080p → 4K), smooth to a higher frame rate (e.g. 30 → 60 fps), final audio clean-up/mastering of the mix.
   - Both appear in the estimate (time, size, GPU/CPU), in saved export presets, in equal-part and From/To exports consistently (parts computed from the same enhanced result), and offer "Show a sample" (a few seconds) before starting.
3. **Export time calculator:** the toolbar "Est. export" and the export dialog's estimate (existing estimator, A10) include every enhancement: per-source enhancement only for sources without a cached enhanced copy, final-output upscaling/interpolation by output frames and pixels, audio clean-up by audio length. Separate learned rates per enhancement type and per device (GPU model / CPU), recorded after real runs like the existing copy/encode rates; "Show a sample" also calibrates the rate. Until there's data, show a range marked as rough and say the first run will refine it. The breakdown tooltip lists enhancement time separately (e.g. "Enhancing 42 clips: 18–25 min; 4K upscale: 1 h 10 min–1 h 30 min"). Disk-space checks include enhanced copies and intermediate frames.
4. Jobs: pause/resume/retry, low-disk checks, protected media → protected enhanced copies; nothing runs while locked unless "keep protected jobs running" is on.

## Models
Downloaded on demand with integrity checks; commercial-use licence verified per model; GPU first, CPU fallback (slow, and the estimate says so).

## Rough scale
~15k–24k lines including export integration; ~22–28 tasks.
