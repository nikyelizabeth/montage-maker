# codec:bench video4k-2160p30

{"generated":"2026-11-11T00:32:00.475Z","set":"video4k","size":"3840x2160","fps":30,"seconds":4,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| H.264 libx264 crf18 medium (current CPU default family) | yes | 6.4 | 0.21 | 350.63 | 0.929663 | 40.276871 | 0.953476 | 42.036306 | 78 |
| H.264 h264_nvenc p5 cq19 | yes | 18.7 | 0.62 | 96.12 | 0.875797 | 38.495843 | 0.90339 | 39.397251 | 80.9 |
| HEVC libx265 crf20 medium | yes | 5.1 | 0.17 | 73.27 | 0.870508 | 38.0036 | 0.900537 | 39.03552 | 63.3 |
| HEVC hevc_nvenc p5 cq21 | yes | 13.9 | 0.46 | 21.53 | 0.859227 | 36.891126 | 0.893666 | 37.964842 | 114.5 |
| AV1 av1_nvenc p5 cq28 | yes | 14.6 | 0.49 | 33.01 | 0.866344 | 37.995499 | 0.896411 | 38.80893 | 12.4 |
| AV1 libaom-av1 crf30 cpu-used 8 (software) | yes | 6.2 | 0.21 | 38.13 | 0.865116 | 37.83352 | 0.896511 | 38.738 | 24.6 |
| VP9 libvpx-vp9 crf31 realtime cpu-used 8 | yes | 15.1 | 0.5 | 62.45 | 0.869165 | 37.945382 | 0.900152 | 38.953439 | 124.1 |
