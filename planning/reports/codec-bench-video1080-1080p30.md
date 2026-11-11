# codec:bench video1080-1080p30

{"generated":"2026-11-11T00:25:55.316Z","set":"video1080","size":"1920x1080","fps":30,"seconds":10,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| H.264 libx264 crf18 medium (current CPU default family) | yes | 25 | 0.83 | 89.11 | 0.930255 | 40.282576 | 0.95426 | 42.037145 | 329.8 |
| H.264 h264_nvenc p5 cq19 | yes | 74.4 | 2.48 | 16.42 | 0.870556 | 38.146906 | 0.897601 | 38.886877 | 546.7 |
| H.264 h264_qsv (Intel) | NO: frame=    0 fps=0.0 q=0.0 Lsize=       0kB time=N/A bitrate=N/A speed=N/A     | Conversion failed! | | | | | | | | |
| H.264 h264_amf (AMD) | NO: frame=    0 fps=0.0 q=0.0 Lsize=       0kB time=N/A bitrate=N/A speed=N/A     | Conversion failed! | | | | | | | | |
| HEVC libx265 crf20 medium | yes | 21.5 | 0.72 | 19.15 | 0.871082 | 37.986162 | 0.900637 | 38.967244 | 288 |
| HEVC hevc_nvenc p5 cq21 | yes | 77.7 | 2.59 | 9.9 | 0.867596 | 37.807331 | 0.897988 | 38.692853 | 564.4 |
| AV1 av1_nvenc p5 cq28 | yes | 80.4 | 2.68 | 9.73 | 0.868352 | 38.142085 | 0.894859 | 38.828907 | 68.6 |
| AV1 libaom-av1 crf30 cpu-used 8 (software) | yes | 21.9 | 0.73 | 9.37 | 0.865071 | 37.763679 | 0.895416 | 38.55561 | 96.3 |
| VP9 libvpx-vp9 crf31 realtime cpu-used 8 | yes | 54.2 | 1.81 | 16.51 | 0.869139 | 37.862239 | 0.899727 | 38.812614 | 338.9 |
| VP9 libvpx-vp9 crf31 good cpu-used 4 | yes | 18.3 | 0.61 | 9.38 | 0.866988 | 37.910231 | 0.898808 | 38.947787 | 371.8 |
