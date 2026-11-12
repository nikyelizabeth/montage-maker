# cache:bench codecs-1080p-noise0

`{"generated":"2026-11-11T13:25:02.083Z","part":"codecs","size":"1920x1080","fps":30,"seconds":4,"frames":120,"noise":0,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","node":"v24.17.0","zstd":true,"crc32":true,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"ramGB":32}`

| Candidate | ok | encodeFps | encodeCores | bytes | mbps | mbPerFrame | decodeFps | decodePix | decodeCores | decodeCpuS | decodeMaxRssMB | ssimY | psnrY | ssim | psnr | bitExactVsInput | rawMBPerFrame | ratio |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| H.264 proxy (current: veryfast fastdecode crf26 g12 420) | true | 96.5 | 12.79 | 2231396 | 4.5 | 0.02 | 669.4 | yuv420p | 7.52 | 0.8 | 165 | 0.989481 | 41.033009 | 0.988363 | 39.825589 |  |  |  |
| VP9 alpha proxy (current: realtime crf30 g12 yuva420p) | true | 57 | 8.82 | 4926619 | 9.9 | 0.04 | 678.9 | yuv420p | 6.25 | 0.84 | 102 | 0.995599 | 46.941673 | 0.993173 | 42.699556 |  |  |  |
| H.264 all-intra crf18 fastdecode 420 | true | 109.5 | 13.26 | 9822741 | 19.6 | 0.08 | 959.4 | yuv420p | 10.56 | 0.81 | 145 | 0.999208 | 53.050077 | 0.996488 | 44.415356 |  |  |  |
| MJPEG q3 422 (ffmpeg native jpeg) | true | 113.5 | 12.75 | 14766464 | 29.5 | 0.12 | 260.3 | yuvj422p | 1.05 | 0.45 | 36 | 0.99786 | 50.102113 | 0.996896 | 45.604851 |  |  |  |
| UT Video 420 8-bit (lossless) | true | 120.2 | 12.69 | 70310470 | 140.6 | 0.59 | 1019.6 | yuv420p | 5.47 | 0.44 | 143 | 1 | inf | 0.997134 | 45.372496 |  |  |  |
| UT Video RGBA 8-bit (lossless, alpha) | true | 86.1 | 14.76 | 165449298 | 330.9 | 1.38 | 326.8 | gbrap | 8.11 | 2.58 | 310 | 0.999094 | 52.040934 | 0.998011 | 47.132323 |  |  |  |
| MagicYUV 422 10-bit (lossless) | true | 105.6 | 13.18 | 93269222 | 186.5 | 0.78 | 677.2 | yuv422p | 6.32 | 0.77 | 117 | 1 | inf | 0.998514 | 47.479338 |  |  |  |
| FFV1 v3 444 10-bit slices16 g1 (lossless vs ref) | true | 87.3 | 11.75 | 41213336 | 82.4 | 0.34 | 168.8 | yuv444p10le | 13.36 | 8.2 | 285 | 1 | inf | 1 | inf |  |  |  |
| FFV1 v3 420 8-bit slices16 g1 coder1 | true | 102.9 | 12.85 | 21492479 | 43 | 0.18 | 318.5 | yuv420p | 13.5 | 4.16 | 143 | 1 | inf | 0.997134 | 45.372496 |  |  |  |
| CineForm cfhd high 422 10-bit | true | 81.3 | 14.67 | 43598922 | 87.2 | 0.36 | 136.8 | yuv422p10le | 4.85 | 3.66 | 530 | 0.999609 | 58.667554 | 0.998127 | 47.134636 |  |  |  |
| CineForm cfhd film3 RGBA 12-bit (alpha) | true | 47.6 | 15.68 | 101705310 | 203.4 | 0.85 | 71.8 | gbrap12le | 5.05 | 7.56 | 971 | 0.999115 | 52.200871 | 0.998104 | 47.372597 |  |  |  |
| DNxHR SQ 8-bit 422 (internal only) | true | 87.3 | 10.15 | 72746228 | 145.5 | 0.61 | 573.9 | yuv422p | 7.81 | 1 | 168 | 0.999754 | 60.902288 | 0.998144 | 47.221163 |  |  |  |
| DNxHR HQX 10-bit 422 (internal only) | true | 88.5 | 12.72 | 110101748 | 220.2 | 0.92 | 441.4 | yuv422p10le | 7.5 | 1.5 | 301 | 0.999993 | 76.471063 | 0.998548 | 47.508333 |  |  |  |
| QOI RGBA 8-bit sequence | true | 112.5 | 14.08 | 58506487 | 117 | 0.49 | 564.5 | rgba | 9.73 | 1.63 | 295 | 0.999094 | 52.040934 | 0.998011 | 47.132323 |  |  |  |
| PNG RGB 8-bit sequence (reference image codec) | true | 115.3 | 14.06 | 44798428 | 89.6 | 0.37 | 759.8 | rgb24 | 10.96 | 1.25 | 141 | 0.999094 | 52.040934 | 0.998011 | 47.132323 |  |  |  |
| AV1 all-intra libaom cpu-used 8 crf20 420 10-bit | true | 13 | 4.26 | 5716458 | 11.4 | 0.05 | 105.7 | yuv420p10le | 4.83 | 5.14 | 126 | 0.998143 | 52.386389 | 0.996381 | 44.886945 |  |  |  |
| MMFC prototype zstd-1 per-frame + index, rgba (lossless) | true | 143.2 | 1 | 40774068 | 81.5 | 0.34 | 127.2 | rgba | 1 |  |  | 0.999094 | 52.040934 |  |  | true | 8.29 | 24.41 |
| MMFC prototype zstd-3 per-frame + index, rgba (lossless) | true | 91.9 | 1 | 39430161 | 78.9 | 0.33 | 116 | rgba | 1 |  |  | 0.999094 | 52.040934 |  |  | true | 8.29 | 25.24 |
| MMFC prototype deflate-1 per-frame + index, rgba (lossless) | true | 76 | 1 | 51157173 | 102.3 | 0.43 | 121.5 | rgba | 1 |  |  | 0.999094 | 52.040934 |  |  | true | 8.29 | 19.46 |
| MMFC prototype zstd-1 per-frame + index, yuv420p (lossless) | true | 339.9 | 1 | 17328962 | 34.7 | 0.14 | 342.3 | yuv420p | 1 |  |  | 1 | inf |  |  | true | 3.11 | 21.54 |
| MMFC prototype zstd-3 per-frame + index, yuv420p (lossless) | true | 223 | 1 | 17291462 | 34.6 | 0.14 | 290.4 | yuv420p | 1 |  |  | 1 | inf |  |  | true | 3.11 | 21.59 |
| MMFC prototype deflate-1 per-frame + index, yuv420p (lossless) | true | 188.9 | 1 | 23071878 | 46.1 | 0.19 | 292 | yuv420p | 1 |  |  | 1 | inf |  |  | true | 3.11 | 16.18 |
| MMFC prototype zstd-1 per-frame + index, yuv422p10le (lossless) | true | 142.7 | 1 | 36487152 | 73 | 0.3 | 133.9 | yuv422p10le | 1 |  |  | 1 | inf |  |  | true | 8.29 | 27.28 |
| MMFC prototype zstd-3 per-frame + index, yuv422p10le (lossless) | true | 90.3 | 1 | 36262605 | 72.5 | 0.3 | 112.9 | yuv422p10le | 1 |  |  | 1 | inf |  |  | true | 8.29 | 27.45 |
| MMFC prototype deflate-1 per-frame + index, yuv422p10le (lossless) | true | 78.3 | 1 | 48299583 | 96.6 | 0.4 | 131.1 | yuv422p10le | 1 |  |  | 1 | inf |  |  | true | 8.29 | 20.61 |
