# codec:bench video4k-2160p30-long120s-delivery-nvenc

{"generated":"2026-11-11T12:14:59.786Z","set":"video4k","size":"3840x2160","fps":30,"seconds":120,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference","mode":"direct lavfi source"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| source only (testsrc2 + noise, no encoder) | yes | 108.9 | 3.63 |  |  |  |  |  |  |
| H.264 h264_nvenc p5 cq19 | yes | 76.9 | 2.56 | 94.86 |  |  |  |  | 127 |
| AV1 av1_nvenc p5 cq28 | yes | 77.3 | 2.58 | 30.06 |  |  |  |  | 23.8 |
