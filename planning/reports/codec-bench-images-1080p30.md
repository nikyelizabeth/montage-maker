# codec:bench images-1080p30

{"generated":"2026-11-11T00:32:39.935Z","set":"images","size":"1920x1080","fps":30,"seconds":2,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| PNG 16-bit RGB sequence | yes | 10.9 | 0.36 | 1837.63 | 0.963219 | 42.580293 | 0.96629 | 41.514533 | 113.5 |
| PNG 8-bit RGBA sequence | yes | 13.8 | 0.46 | 835.95 | 0.957711 | 41.980911 | 0.962088 | 40.949557 | 194.3 |
| TIFF 16-bit RGB deflate sequence | yes | 12.1 | 0.4 | 1828.47 | 0.963219 | 42.580293 | 0.96629 | 41.514533 | 97 |
| OpenEXR half float zip1 sequence | yes | 13.8 | 0.46 | 1972.22 | 0.96351 | 42.60088 | 0.966427 | 41.50995 | 109 |
| DPX 10-bit sequence | yes | 33.1 | 1.1 | 1991.06 | 0.961957 | 42.44485 | 0.965236 | 41.370535 | 141.2 |
