# cache:bench seek-1080p

`{"generated":"2026-11-11T13:26:58.095Z","part":"seek","size":"1920x1080","fps":30,"seconds":4,"frames":120,"noise":6,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","node":"v24.17.0","zstd":true,"crc32":true,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"ramGB":32,"spawnBaselineMs":24.5}`

| Candidate | ok | forwardMed | forwardP95 | backwardMed | backwardP95 | randomMed | randomP95 |
|---|---|---|---|---|---|---|---|
| H.264 proxy (current: veryfast fastdecode crf26 g12 420) | true | 44.4 | 55.32 | 51.9 | 63.38 | 44.78 | 55.5 |
| VP9 alpha proxy (current: realtime crf30 g12 yuva420p) | true | 111.07 | 113.61 | 127.29 | 154.32 | 112.6 | 153.62 |
| H.264 all-intra crf18 fastdecode 420 | true | 73.75 | 85.44 | 68.51 | 70.87 | 69.61 | 77.67 |
| MJPEG q3 422 (ffmpeg native jpeg) | true | 6.53 | 22.55 | 6.95 | 8.23 | 6.86 | 10.6 |
| UT Video 420 8-bit (lossless) | true | 32.55 | 34.81 | 33.29 | 43.06 | 33.76 | 39.29 |
| UT Video RGBA 8-bit (lossless, alpha) | true | 85.53 | 100.22 | 84.87 | 91.67 | 81.48 | 88.75 |
| FFV1 v3 420 8-bit slices16 g1 coder1 | true | 245.72 | 247.35 | 246.31 | 255.09 | 245.48 | 253.26 |
| CineForm cfhd high 422 10-bit | true | 366.02 | 372.8 | 375.33 | 394.4 | 370.64 | 380.4 |
| DNxHR SQ 8-bit 422 (internal only) | true | 57.8 | 98.06 | 46.93 | 53.77 | 47.65 | 62.57 |
| QOI RGBA 8-bit sequence | true | 41.24 | 44.78 | 40.94 | 44.58 | 42.1 | 45.64 |
| AV1 all-intra libaom cpu-used 8 crf20 420 10-bit | true | 92.98 | 98.01 | 95.05 | 104.61 | 95.8 | 106.97 |
| MMFC prototype zstd-1 per-frame + index, rgba (lossless) | true | 18.67 | 20.72 | 18.5 | 21.63 | 17.91 | 24.08 |
| MMFC prototype zstd-1 per-frame + index, yuv420p (lossless) | true | 4.39 | 6.97 | 4.57 | 5.83 | 3.99 | 6.1 |
| MMFC prototype zstd-1 per-frame + index, yuv422p10le (lossless) | true | 16.5 | 24.37 | 17.87 | 20.66 | 16.14 | 21.3 |
