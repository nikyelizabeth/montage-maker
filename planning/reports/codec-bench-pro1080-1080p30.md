# codec:bench pro1080-1080p30

{"generated":"2026-11-11T00:23:28.216Z","set":"pro1080","size":"1920x1080","fps":30,"seconds":6,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| Edit master (prores_ks HQ 422 10-bit) — current | yes | 20.1 | 0.67 | 232.53 | 0.977339 | 44.086585 | 0.97832 | 42.846582 | 439.8 |
| DNxHR SQ 8-bit 422 | yes | 41 | 1.37 | 145.49 | 0.939625 | 41.083382 | 0.953755 | 41.219179 | 637.7 |
| DNxHR HQ 8-bit 422 | yes | 41 | 1.37 | 220.2 | 0.976826 | 45.108196 | 0.974566 | 43.113321 | 639.7 |
| DNxHR HQX 10-bit 422 | yes | 33.1 | 1.1 | 220.2 | 0.973318 | 44.677939 | 0.976167 | 43.429651 | 405.8 |
| DNxHR 444 10-bit | yes | 29.6 | 0.99 | 440.4 | 0.992223 | 50.053197 | 0.994825 | 51.937209 | 325.4 |
| DNxHR HQ 8-bit 422 in MXF OP1a | yes | 40.7 | 1.36 | 220.45 | 0.976826 | 45.108196 | 0.974566 | 43.113321 | 556.5 |
| CineForm cfhd film3 422 10-bit | yes | 40.8 | 1.36 | 546.26 | 0.998807 | 56.928663 | 0.994608 | 46.232028 | 53.2 |
| CineForm cfhd high 422 10-bit | yes | 41.9 | 1.4 | 265.36 | 0.981269 | 46.09039 | 0.985095 | 44.418372 | 64.3 |
| CineForm cfhd film3 RGB 12-bit (gbrp12le) | yes | 36.8 | 1.23 | 802.86 | 0.961351 | 42.366728 | 0.964748 | 41.213075 | 31.2 |
| CineForm cfhd film3 RGBA 12-bit alpha (gbrap12le) | yes | 33 | 1.1 | 821.05 | 0.961351 | 42.366728 | 0.964748 | 41.213075 | 30.3 |
| FFV1 v3 422 10-bit slices16 crc (lossless) | yes | 32.4 | 1.08 | 574.72 | 1 | inf | 0.995986 | 46.793734 | 71.4 |
| UT Video 422 8-bit (lossless) | yes | 43.9 | 1.46 | 526.91 | 1 | inf | 0.995052 | 46.581673 | 629.2 |
| MJPEG q2 (proxy candidate) | yes | 44.7 | 1.49 | 132.19 | 0.947069 | 41.80577 | 0.954747 | 41.223171 | 117.6 |
| H.264 intra libx264 crf12 422 10-bit in MOV (muxer tags ai13 AVC-Intra) | yes | 25.8 | 0.86 | 219.95 | 0.150573 | 5.744224 | 0.206572 | 5.386075 | 534.8 |
| H.264 intra libx264 crf12 422 10-bit in MKV | yes | 26.4 | 0.88 | 219.96 | 0.986147 | 46.877084 | 0.985334 | 44.429678 | 146.1 |
| H.264 intra libx264 crf12 420 8-bit in MP4 (proxy candidate) | yes | 31.8 | 1.06 | 192.43 | 0.985595 | 46.816663 | 0.979816 | 42.797497 | 218.2 |
