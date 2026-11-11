# codec:bench video1080-1080p60

{"generated":"2026-11-11T00:28:31.238Z","set":"video1080","size":"1920x1080","fps":60,"seconds":5,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| H.264 libx264 crf18 medium (current CPU default family) | yes | 33.2 | 0.55 | 54.91 | 0.873373 | 38.06196 | 0.908415 | 39.418079 | 482.6 |
| H.264 h264_nvenc p5 cq19 | yes | 74.8 | 1.25 | 41.71 | 0.874615 | 38.313093 | 0.901714 | 39.126912 | 376.7 |
| H.264 h264_qsv (Intel) | NO: frame=    0 fps=0.0 q=0.0 Lsize=       0kB time=N/A bitrate=N/A speed=N/A     | Conversion failed! | | | | | | | | |
| H.264 h264_amf (AMD) | NO: frame=    0 fps=0.0 q=0.0 Lsize=       0kB time=N/A bitrate=N/A speed=N/A     | Conversion failed! | | | | | | | | |
| HEVC libx265 crf20 medium | yes | 25.8 | 0.43 | 16.03 | 0.864123 | 37.630585 | 0.896297 | 38.644127 | 321.6 |
| HEVC hevc_nvenc p5 cq21 | yes | 71.2 | 1.19 | 16.67 | 0.866611 | 37.722999 | 0.897318 | 38.623825 | 411.6 |
| AV1 av1_nvenc p5 cq28 | yes | 71.8 | 1.2 | 19.56 | 0.868804 | 38.166207 | 0.89373 | 38.789371 | 50.2 |
| AV1 libaom-av1 crf30 cpu-used 8 (software) | yes | 18.6 | 0.31 | 17.81 | 0.865155 | 37.773064 | 0.895272 | 38.530639 | 69.5 |
| VP9 libvpx-vp9 crf31 realtime cpu-used 8 | yes | 59.3 | 0.99 | 32.93 | 0.869054 | 37.859185 | 0.899595 | 38.8046 | 377.9 |
| VP9 libvpx-vp9 crf31 good cpu-used 4 | yes | 17.5 | 0.29 | 18.49 | 0.866987 | 37.914963 | 0.898777 | 38.953934 | 381.9 |
