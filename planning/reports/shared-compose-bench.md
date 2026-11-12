# Shared compose re-measure (3514nb, 2026-11-11T15:06:49.127Z)

Product arguments (src/main/sharedOutputs.ts, export x264 standard, variantFilter). Synthetic loop-heavy 16-panel 1920x1080 scene, 10 s at 30 fps, 16 encoder threads, Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz (20 logical), free memory at start 8262 MB. 2 rounds, median wall. NOT a quiet PC run: indicative.

| Row | Wall ms (runs) | CPU s | Peak RSS MB |
|---|---|---|---|
| separate_4 | 5908 (5738, 5908) | 44.32 | 1108 |
| shared_4 | 3855 (3855, 3827) | 31.45 | 1694 |

Shared vs separate: wall -35 %, CPU -29 %. Memory guard estimate: 1 output 1110 MB, 4 outputs 2205 MB (measured peak RSS above).

## Decoded MD5 (video + audio), shared vs separate

- main: true
- 720p: true
- vertical-9x16: true
- 360p: true
