# Preview / Export parity results (ARCH-3, corrected in REVIEW-haiku-work)

Run: `node planning/app/checks/arch3-parity.mjs` (after `npm run build`), on the isolated test instance (fresh data folder, H1 helper). Each row compares the Preview frame at the same time with the exported file's frame. The compared time is t = 1.0167 s: the middle of frame 30 at 30 fps (`Math.floor(t * fps) / fps + 0.5 / fps` in `planning/app/checks/lib/fresh.mjs`). Numbers are 0..255 per channel over the compared region. The script lives under `planning/` (not tracked by Git); the numbers below were reproduced a second time on 2026-11-04 and match to the digit for P1-P3.

Gate (H1, unchanged): mean absolute difference < 3. Max difference and pixels over 8 are recorded for information.

**Frame grab rule (important).** `ffmpeg -ss <middle of a frame>` returns the NEXT frame (found in KP-keyframe-parity). For video the export must be grabbed half a frame earlier (`exportShift: -0.5 / fps`) to hit the same frame number as the Preview. Still images do not move, so P1-P3 are not affected.

| Case | Source media | Mean | Max | Pixels over 8 | Result |
|---|---|---|---|---|---|
| P1 photos + empty panel on background, whole frame | 640x480 PNG | 1.39 | 9 | 8 | PASS |
| P2 two overlapping photos, overlap region | 640x480 PNG | 0.997 | 1 | 0 | PASS |
| P3 sepia filter + opacity 0.6, whole frame | 640x480 PNG | 0.748 | 114 | 2866 | PASS by the gate, known edge difference |
| P4 video clip (clip01, 640x360, 3 s, shown at 1280x720) at frame 30, same frame number | 640x360 MP4 | 1.988 | 124 | 156241 | PASS |
| P4b the same export grabbed one frame late (the first run's grab, information only) | 640x360 MP4 | 5.067 | 255 | 215150 | not a product result |

## Documented exceptions and open items

1. **P3 sepia / picture edge (known).** The mean is small, but 2866 values differ by more than 8 levels, maximum 114. H1 already traced the maximum to a one-pixel picture edge: the export centres the picture 1 px differently at some sizes (H1 report, case C; not fixed). It is a layout rounding difference, not a colour-path difference. Sepia colour itself is within the gate. Before new colour or effect work relies on exact edges, either fix the 1 px centring or keep the mean gate.
2. **P4 video frame (resolved as a harness error).** The first ARCH-3 run recorded FAIL (mean 5.07, max 255) because it grabbed the export frame one frame late. With the same-frame grab the mean is 1.99, under the gate of 3 (KP-keyframe-parity's controls are about 1.15; a video upscaled 2x from 640x360 has more edge detail, so the scaler difference between the canvas and swscale shows more). Pixels over 8 are 17% of the frame (156k values of about 2.8M compared), all at edges (max 124); this is the expected cost of two different upscalers. No product bug found. If a future change should reduce it, compare with a native-size project (1280x720 source) as the control.
3. The gate is a mean over the whole frame, so a small moving object could hide in it. Cases that matter (keyframes, effects) use region-limited comparisons and a control (see KP-keyframe-parity).

## Not measured

- **Audio parity** (preview mix vs export mix: offset within 1 ms, loudness within 0.5 LU): not run in this task. Export offsets are placed with `adelay` at whole samples (`src/main/mix.ts`, `Math.round(e.at * RATE)`), so the export-side quantisation is at most half a sample (about 0.01 ms at 48 kHz). The preview side has not been measured.
- **Frames at other times, other effects, transitions, HDR:** not covered by this set. The 1.6.19 and 1.6.22 effect releases must add parity cases per effect (ARCH-7).
- **Rerun:** 1.6.25 (ARCH-8). Results are input to the owner's compositor decision; no compositor is authorized by these numbers.
