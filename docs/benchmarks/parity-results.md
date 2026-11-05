# Preview / Export parity results (ARCH-3)

Run: `node planning/app/checks/arch3-parity.mjs` (after `npm run build`), on the isolated test instance (fresh data folder, H1 helper). Each row compares the Preview frame at the same time with the exported file's frame. The compared time was reported by the helper as t = 1.0167 s (the helper snaps the requested 1.0 s to its frame grid; the exact snapping rule is in `planning/app/checks/lib/fresh.mjs`). Numbers are 0..255 per channel over the compared region.

Gate (H1, unchanged): mean absolute difference < 3. Max difference and pixels over 8 are recorded for information.

| Case | Source media | Mean | Max | Pixels over 8 | Result |
|---|---|---|---|---|---|
| P1 photos + empty panel on background, whole frame | 640x480 PNG | 1.39 | 9 | 8 | PASS |
| P2 two overlapping photos, overlap region | 640x480 PNG | 0.997 | 1 | 0 | PASS |
| P3 sepia filter + opacity 0.6, whole frame | 640x480 PNG | 0.748 | 114 | 2866 | PASS by the gate, **known difference** |
| P4 video clip (clip01, 640x360, 3 s) at 1.0 s, whole frame | 640x360 MP4 | 5.067 | 255 | 215150 | **FAIL** (open) |

## Documented exceptions and open items

1. **P3 sepia (known difference).** The mean is small but up to 2866 pixels differ by more than 8 levels, with a maximum of 114. This is consistent with the separately written WebGL and FFmpeg colour paths (see the rendering architecture spec, section 1.4). Not yet investigated. Track it in HANDOFF unresolved issues before any new colour or effect work relies on sepia parity.
2. **P4 video frame (open, failing).** Mean 5.07 and maximum 255 over about 215k pixels. A mean this high with saturated maxima suggests a frame or scale mismatch (for example one-frame offset, or a different scaler for the 640x360 to 1280x720 upscale), not only rounding. Not diagnosed in this task. This is a release-blocking class of issue under the roadmap rules (Preview vs export mismatch), so the owner should see it before 1.6.5 ships. Next step: compare the export frame against a decoded reference frame at the same index, then against the preview at 1.0 s and 1.0333 s.

## Not measured

- **Audio parity** (preview mix vs export mix: offset within 1 ms, loudness within 0.5 LU): not run in this task. Export offsets are placed with `adelay` at whole samples (`src/main/mix.ts`, `Math.round(e.at * RATE)`), so the export-side quantisation is at most half a sample (about 0.01 ms at 48 kHz). The preview side has not been measured.
- **Frames at other times, other effects, transitions, HDR:** not covered by this set. The 1.6.19 and 1.6.22 effect releases must add parity cases per effect (ARCH-7).
- **Rerun:** 1.6.25 (ARCH-8). Results are input to the owner's compositor decision; no compositor is authorized by these numbers.
