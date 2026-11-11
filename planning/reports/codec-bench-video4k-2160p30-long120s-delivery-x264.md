# codec:bench video4k-2160p30-long120s-delivery-x264

{"generated":"2026-11-11T12:22:26.159Z","set":"video4k","size":"3840x2160","fps":30,"seconds":120,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference","mode":"direct lavfi source"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| source only (testsrc2 + noise, no encoder) | yes | 109.3 | 3.64 |  |  |  |  |  |  |
| H.264 libx264 crf18 medium (current CPU default family) | yes | 9.6 | 0.32 | 347.68 |  |  |  |  | 107.9 |
