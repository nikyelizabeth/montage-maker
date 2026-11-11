# codec:bench pro1080-1080p30-long120s-masters

{"generated":"2026-11-11T11:58:15.160Z","set":"pro1080","size":"1920x1080","fps":30,"seconds":120,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference","mode":"direct lavfi source"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| source only (testsrc2 + noise, no encoder) | yes | 331.2 | 11.04 | undefined | undefined | undefined | undefined | undefined | undefined |
| DNxHR HQX 10-bit 422 | yes | 87.2 | 2.91 | 220.2 | undefined | undefined | undefined | undefined | 735.2 |
| FFV1 v3 422 10-bit slices16 crc (lossless) | yes | 55.2 | 1.84 | 574.77 | undefined | undefined | undefined | undefined | 79.6 |
