# codec:bench pro1080-2160p30-long120s-masters-dnxhr

{"generated":"2026-11-11T12:04:50.681Z","set":"pro1080","size":"3840x2160","fps":30,"seconds":120,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference","mode":"direct lavfi source, null sink"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| source only (testsrc2 + noise, no encoder) | yes | 80 | 2.67 |  |  |  |  |  |  |
| DNxHR HQX 10-bit 422 | yes | 22.9 | 0.76 |  |  |  |  |  |  |
