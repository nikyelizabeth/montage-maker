# cache:bench panels-540p

`{"generated":"2026-11-11T13:28:52.230Z","part":"panels","size":"960x540","fps":30,"seconds":4,"frames":120,"noise":6,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","node":"v24.17.0","zstd":true,"crc32":true,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"ramGB":32}`

| Candidate | panels | ok | minStreamFps | medianStreamFps | aggregateFps | realtime | diskMBps |
|---|---|---|---|---|---|---|---|
| H.264 proxy (current: veryfast fastdecode crf26 g12 420) | 4 | true | 1046.7 | 1078.87 | 3781 | true | 1 |
| H.264 proxy (current: veryfast fastdecode crf26 g12 420) | 9 | true | 408.5 | 420.12 | 3399 | true | 1 |
| H.264 proxy (current: veryfast fastdecode crf26 g12 420) | 16 | true | 227.2 | 242.23 | 3248 | true | 3 |
| H.264 proxy (current: veryfast fastdecode crf26 g12 420) | 25 | true | 158.6 | 182.25 | 3418 | true | 4 |
| VP9 alpha proxy (current: realtime crf30 g12 yuva420p) | 4 | true | 283.9 | 290.81 | 1134 | true | 4 |
| VP9 alpha proxy (current: realtime crf30 g12 yuva420p) | 9 | true | 227.3 | 233.18 | 1972 | true | 8 |
| VP9 alpha proxy (current: realtime crf30 g12 yuva420p) | 16 | true | 193.2 | 196.78 | 2836 | true | 14 |
| VP9 alpha proxy (current: realtime crf30 g12 yuva420p) | 25 | true | 126.5 | 132.01 | 2847 | true | 23 |
| H.264 all-intra crf18 fastdecode 420 | 4 | true | 361.1 | 365.38 | 1405 | true | 11 |
| H.264 all-intra crf18 fastdecode 420 | 9 | true | 300 | 309.98 | 2517 | true | 25 |
| H.264 all-intra crf18 fastdecode 420 | 16 | true | 229.4 | 234.78 | 3218 | true | 44 |
| H.264 all-intra crf18 fastdecode 420 | 25 | true | 146.9 | 162.89 | 3242 | true | 69 |
| MJPEG q3 422 (ffmpeg native jpeg) | 4 | true | 528 | 541.25 | 2055 | true | 11 |
| MJPEG q3 422 (ffmpeg native jpeg) | 9 | true | 412.4 | 434.33 | 3493 | true | 25 |
| MJPEG q3 422 (ffmpeg native jpeg) | 16 | true | 317.5 | 324.22 | 4311 | true | 44 |
| MJPEG q3 422 (ffmpeg native jpeg) | 25 | true | 225 | 236.99 | 4439 | true | 69 |
| UT Video 420 8-bit (lossless) | 4 | true | 508.6 | 520.43 | 1996 | true | 51 |
| UT Video 420 8-bit (lossless) | 9 | true | 382.3 | 387.11 | 3127 | true | 115 |
| UT Video 420 8-bit (lossless) | 16 | true | 245.1 | 264.45 | 3279 | true | 204 |
| UT Video 420 8-bit (lossless) | 25 | true | 139.4 | 162.17 | 3240 | true | 318 |
| FFV1 v3 420 8-bit slices16 g1 coder1 | 4 | true | 39.8 | 39.87 | 159 | true | 48 |
| FFV1 v3 420 8-bit slices16 g1 coder1 | 9 | true | 35.5 | 36.03 | 318 | true | 107 |
| FFV1 v3 420 8-bit slices16 g1 coder1 | 16 | true | 30.7 | 31 | 486 | true | 191 |
| FFV1 v3 420 8-bit slices16 g1 coder1 | 25 | true | 20.8 | 21.41 | 512 | false | 298 |
| CineForm cfhd high 422 10-bit | 4 | true | 144.6 | 145.07 | 571 | true | 36 |
| CineForm cfhd high 422 10-bit | 9 | true | 76 | 77.19 | 680 | true | 80 |
| CineForm cfhd high 422 10-bit | 16 | true | 42 | 43.06 | 655 | true | 143 |
| CineForm cfhd high 422 10-bit | 25 | true | 29.1 | 30.23 | 688 | false | 223 |
| DNxHR SQ 8-bit 422 (internal only) | 4 | true | 361.1 | 363.04 | 1402 | true | 18 |
| DNxHR SQ 8-bit 422 (internal only) | 9 | true | 318.3 | 323.85 | 2654 | true | 41 |
| DNxHR SQ 8-bit 422 (internal only) | 16 | true | 263 | 268.48 | 3672 | true | 73 |
| DNxHR SQ 8-bit 422 (internal only) | 25 | true | 171.9 | 180.92 | 3598 | true | 114 |
| MMFC prototype zstd-1 yuv420p (worker threads) | 4 | true | 423.7 | 437.56 | 1538 | true | 32 |
| MMFC prototype zstd-1 yuv420p (worker threads) | 9 | true | 222.6 | 232.71 | 1732 | true | 71 |
| MMFC prototype zstd-1 yuv420p (worker threads) | 16 | true | 123.9 | 137.9 | 1720 | true | 127 |
| MMFC prototype zstd-1 yuv420p (worker threads) | 25 | true | 67.3 | 88.61 | 1585 | true | 198 |
| MMFC prototype zstd-1 rgba (worker threads) | 4 | true | 177.4 | 180.75 | 478 | true | 109 |
| MMFC prototype zstd-1 rgba (worker threads) | 9 | true | 85.2 | 86.94 | 726 | true | 246 |
| MMFC prototype zstd-1 rgba (worker threads) | 16 | true | 47.3 | 50.58 | 731 | true | 437 |
| MMFC prototype zstd-1 rgba (worker threads) | 25 | true | 28.9 | 37.6 | 693 | false | 683 |
