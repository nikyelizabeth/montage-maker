# cache:bench codecs-1080p

`{"generated":"2026-11-11T13:18:38.990Z","part":"codecs","size":"1920x1080","fps":30,"seconds":4,"frames":120,"noise":6,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","node":"v24.17.0","zstd":true,"crc32":true,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"ramGB":32}`

| Candidate | ok | encodeFps | encodeCores | bytes | mbps | mbPerFrame | decodeFps | decodePix | decodeCores | decodeCpuS | decodeMaxRssMB | ssimY | psnrY | ssim | psnr | error | bitExactVsInput | rawMBPerFrame | ratio |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| H.264 proxy (current: veryfast fastdecode crf26 g12 420) | true | 40.5 | 13.67 | 2412898 | 4.8 | 0.02 | 821.3 | yuv420p | 9.82 | 0.95 | 165 | 0.851773 | 36.238697 | 0.885586 | 36.416652 |  |  |  |  |
| VP9 alpha proxy (current: realtime crf30 g12 yuva420p) | true | 31 | 12.42 | 12215092 | 24.4 | 0.1 | 304.9 | yuv420p | 4.63 | 1.45 | 103 | 0.877187 | 38.18668 | 0.901067 | 38.035607 |  |  |  |  |
| H.264 all-intra crf18 fastdecode 420 | true | 41.2 | 14.22 | 44236050 | 88.5 | 0.37 | 694.1 | yuv420p | 13.37 | 1.48 | 168 | 0.94216 | 41.016197 | 0.938724 | 39.550736 |  |  |  |  |
| MJPEG q3 422 (ffmpeg native jpeg) | true | 42.5 | 13.49 | 37734814 | 75.5 | 0.31 | 160 | yuvj422p | 1.08 | 0.78 | 37 | 0.911018 | 39.622462 | 0.932434 | 39.913168 |  |  |  |  |
| UT Video 420 8-bit (lossless) | true | 42.6 | 13.42 | 199202916 | 398.4 | 1.66 | 753.7 | yuv420p | 7.62 | 0.95 | 156 | 1 | inf | 0.991076 | 44.449859 |  |  |  |  |
| UT Video RGBA 8-bit (lossless, alpha) | true | 40.1 | 14.03 | 416376686 | 832.8 | 3.47 | 298.4 | gbrap | 8.97 | 3.22 | 348 | 0.958265 | 42.023282 | 0.962568 | 40.955402 |  |  |  |  |
| MagicYUV 422 10-bit (lossless) | true | 41.3 | 13.59 | 265723356 | 531.4 | 2.21 | 550.5 | yuv422p | 7.05 | 1.22 | 136 | 1 | inf | 0.99505 | 46.615959 |  |  |  |  |
| FFV1 v3 444 10-bit slices16 g1 (lossless vs ref) | true | 28.1 | 14.96 | 415951093 | 831.9 | 3.47 | 49.4 | yuv444p10le | 14.29 | 31.02 | 338 | 1 | inf | 1 | inf |  |  |  |  |
| FFV1 v3 420 8-bit slices16 g1 coder1 | true | 26.8 | 11.79 | 182327423 | 364.7 | 1.52 | 84.4 | yuv420p | 12.14 | 14.89 | 164 | 1 | inf | 0.991076 | 44.449859 |  |  |  |  |
| CineForm cfhd high 422 10-bit | true | 26.4 | 10.62 | 132542946 | 265.1 | 1.1 | 47.7 | yuv422p10le | 2.22 | 5.27 | 540 | 0.981264 | 46.090343 | 0.985089 | 44.439702 |  |  |  |  |
| CineForm cfhd film3 RGBA 12-bit (alpha) | true | 22.2 | 11.65 | 410699698 | 821.4 | 3.42 | 22.5 | gbrap12le | 2.37 | 12.08 | 1007 | 0.961521 | 42.390429 | 0.9649 | 41.26327 |  |  |  |  |
| DNxHR SQ 8-bit 422 (internal only) | true | 27.1 | 10.64 | 72746228 | 145.5 | 0.61 | 414.8 | yuv422p | 9.31 | 1.84 | 168 | 0.939779 | 41.094441 | 0.953849 | 41.238387 |  |  |  |  |
| DNxHR HQX 10-bit 422 (internal only) | true | 25.9 | 14.3 | 110101748 | 220.2 | 0.92 | 315.8 | yuv422p10le | 10.16 | 2.88 | 302 | 0.973418 | 44.694169 | 0.976231 | 43.453441 |  |  |  |  |
| VC-2 / Dirac Pro (ffmpeg vc2) 422 10-bit 200M | true | 13.7 | 6.72 | 99997405 | 200 | 0.83 | 42.3 | yuv422p10le | 2.56 | 7.05 | 93 | 0.919215 | 37.43192 | 0.934705 | 37.891916 |  |  |  |  |
| HAP (snappy DXT1) | false |  |  |  |  |  |  |  |  |  |  |  |  |  |  | Error opening output files: Encoder not found / bench: maxrss=46312kB |  |  |  |
| HAP Alpha | false |  |  |  |  |  |  |  |  |  |  |  |  |  |  | Error opening output files: Encoder not found / bench: maxrss=46324kB |  |  |  |
| HAP Q | false |  |  |  |  |  |  |  |  |  |  |  |  |  |  | Error opening output files: Encoder not found / bench: maxrss=46324kB |  |  |  |
| JPEG XL lossless (libjxl) sequence | false |  |  |  |  |  |  |  |  |  |  |  |  |  |  | Unrecognized option 'distance'. / Error splitting the argument list: Option not found |  |  |  |
| JPEG XL visually lossless d1 (libjxl) sequence | false |  |  |  |  |  |  |  |  |  |  |  |  |  |  | Unrecognized option 'distance'. / Error splitting the argument list: Option not found |  |  |  |
| QOI RGBA 8-bit sequence | true | 40 | 14.37 | 435735578 | 871.5 | 3.63 | 280.6 | rgba | 6.98 | 2.63 | 344 | 0.958265 | 42.023282 | 0.962568 | 40.955402 |  |  |  |  |
| PNG RGB 8-bit sequence (reference image codec) | true | 35.6 | 16.32 | 419671309 | 839.3 | 3.5 | 259.2 | rgb24 | 12.45 | 4.89 | 193 | 0.958265 | 42.023282 | 0.962568 | 40.955402 |  |  |  |  |
| OpenEXR half zip1 sequence | true | 15.4 | 17.58 | 985470080 | 1970.9 | 8.21 | 104.2 | gbrpf32le | 8.8 | 9.31 | 929 | 0.963975 | 42.640242 | 0.966855 | 41.511509 |  |  |  |  |
| OpenEXR half zip16 sequence | true | 13.1 | 17.54 | 935542081 | 1871.1 | 7.8 | 115.4 | gbrpf32le | 8.85 | 8.41 | 934 | 0.963975 | 42.640242 | 0.966855 | 41.511509 |  |  |  |  |
| OpenEXR half rle sequence | true | 14.2 | 14.28 | 1493494823 | 2987 | 12.45 | 109 | gbrpf32le | 2.83 | 2.88 | 1009 | 0.963975 | 42.640242 | 0.966855 | 41.511509 |  |  |  |  |
| AV1 all-intra libaom cpu-used 8 crf20 420 10-bit | true | 11.6 | 6.65 | 7099078 | 14.2 | 0.06 | 89.5 | yuv420p10le | 5.42 | 6.8 | 126 | 0.86947 | 38.345019 | 0.899185 | 38.516102 |  |  |  |  |
| AV1 all-intra SVT-AV1 preset 10 crf20 420 10-bit | true | 10 | 17.94 | 32408482 | 64.8 | 0.27 | 20.4 | yuv420p10le | 2.38 | 13.67 | 220 | 0.927214 | 40.743367 | 0.931086 | 39.821906 |  |  |  |  |
| JPEG 2000 (ffmpeg native j2k) lossless 422 10-bit | true | 12.3 | 15.88 | 362713839 | 725.4 | 3.02 | 14.3 | yuv422p10le | 11.69 | 97.42 | 818 | 0.999915 | 60.977649 | 0.995914 | 46.561875 |  |  |  |  |
| Raw yuv422p10 (NUT) | true | 37.3 | 12.34 | 995332600 | 1990.7 | 8.29 | 250.7 | yuv422p10le | 1.14 | 0.52 | 51 | 1 | inf | 0.995984 | 46.829645 |  |  |  |  |
| Raw RGBA 8-bit (NUT) | true | 40 | 13.55 | 995332600 | 1990.7 | 8.29 | 267.8 | rgba | 1.11 | 0.47 | 51 | 0.958265 | 42.023282 | 0.962568 | 40.955402 |  |  |  |  |
| MMFC prototype zstd-1 per-frame + index, rgba (lossless) | true | 26.8 | 1 | 425654938 | 851.3 | 3.55 | 58 | rgba | 1 |  |  | 0.958265 | 42.023282 |  |  |  | true | 8.29 | 2.34 |
| MMFC prototype zstd-3 per-frame + index, rgba (lossless) | true | 13.8 | 1 | 425563679 | 851.1 | 3.55 | 49 | rgba | 1 |  |  | 0.958265 | 42.023282 |  |  |  | true | 8.29 | 2.34 |
| MMFC prototype deflate-1 per-frame + index, rgba (lossless) | true | 11.3 | 1 | 462236143 | 924.5 | 3.85 | 36.9 | rgba | 1 |  |  | 0.958265 | 42.023282 |  |  |  | true | 8.29 | 2.15 |
| MMFC prototype zstd-1 per-frame + index, yuv420p (lossless) | true | 153.4 | 1 | 111694199 | 223.4 | 0.93 | 222.8 | yuv420p | 1 |  |  | 1 | inf |  |  |  | true | 3.11 | 3.34 |
| MMFC prototype zstd-3 per-frame + index, yuv420p (lossless) | true | 66.1 | 1 | 94814804 | 189.6 | 0.79 | 173.9 | yuv420p | 1 |  |  | 1 | inf |  |  |  | true | 3.11 | 3.94 |
| MMFC prototype deflate-1 per-frame + index, yuv420p (lossless) | true | 44 | 1 | 121120377 | 242.2 | 1.01 | 137.3 | yuv420p | 1 |  |  | 1 | inf |  |  |  | true | 3.11 | 3.08 |
| MMFC prototype zstd-1 per-frame + index, yuv422p10le (lossless) | true | 43.5 | 1 | 369204217 | 738.4 | 3.08 | 83.7 | yuv422p10le | 1 |  |  | 1 | inf |  |  |  | true | 8.29 | 2.7 |
| MMFC prototype zstd-3 per-frame + index, yuv422p10le (lossless) | true | 20.8 | 1 | 292529070 | 585.1 | 2.44 | 70.1 | yuv422p10le | 1 |  |  | 1 | inf |  |  |  | true | 8.29 | 3.4 |
| MMFC prototype deflate-1 per-frame + index, yuv422p10le (lossless) | true | 15.3 | 1 | 358572374 | 717.1 | 2.99 | 47.4 | yuv422p10le | 1 |  |  | 1 | inf |  |  |  | true | 8.29 | 2.78 |
