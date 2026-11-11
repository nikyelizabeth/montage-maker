# codec:bench video1080-1080p30-long120s-delivery

{"generated":"2026-11-11T12:01:24.780Z","set":"video1080","size":"1920x1080","fps":30,"seconds":120,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference","mode":"direct lavfi source"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| source only (testsrc2 + noise, no encoder) | yes | 687.8 | 22.93 |  |  |  |  |  |  |
| H.264 libx264 crf18 medium (current CPU default family) | yes | 39.2 | 1.31 | 89.62 |  |  |  |  | 418.7 |
| H.264 h264_nvenc p5 cq19 | yes | 319.2 | 10.64 | 16.03 |  |  |  |  | 697.3 |
| AV1 av1_nvenc p5 cq28 | yes | 352.7 | 11.76 | 10.23 |  |  |  |  | 70.9 |
