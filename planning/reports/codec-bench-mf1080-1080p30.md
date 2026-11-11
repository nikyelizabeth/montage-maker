# codec:bench mf1080-1080p30

{"generated":"2026-11-11T00:34:10.085Z","set":"mf1080","size":"1920x1080","fps":30,"seconds":10,"ffmpeg":"node_modules\\ffmpeg-static\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"lavfi testsrc2 + temporal noise (alls=6), FFV1 reference"}

Quality: Y-plane SSIM/PSNR vs the reference (the All/average columns also count 4:4:4 -> 4:2:x chroma loss).

| Encoder | OK | Encode fps | x realtime | Mbit/s | SSIM Y | PSNR Y dB | SSIM All | PSNR avg | Decode fps |
|---|---|---|---|---|---|---|---|---|---|
| H.264 h264_mf (Windows Media Foundation) quality 80 | yes | 74 | 2.47 | 74.99 | 0.916843 | 39.875518 | 0.935347 | 40.877702 | 834.7 |
| H.264 h264_mf hw_encoding=1 (MFT on GPU) | yes | 72.1 | 2.4 | 47.58 | 0.891405 | 39.011093 | 0.916694 | 39.980141 | 744.2 |
| H.264 h264_mf cbr 16M | yes | 73.9 | 2.46 | 16.12 | 0.86858 | 37.977306 | 0.898701 | 38.878543 | 1093 |
| HEVC hevc_mf hw_encoding=1 (needs HEVC MFT) | yes | 70.9 | 2.36 | 43.92 | 0.902693 | 39.404121 | 0.921372 | 40.224977 | 217.7 |
| HEVC hevc_mf software (needs HEVC Video Extensions) | NO: frame=    0 fps=0.0 q=0.0 Lsize=       0kB time=N/A bitrate=N/A speed=N/A     | Conversion failed! | | | | | | | | |
| H.264 libx264 crf18 medium (same binary, reference) | yes | 28.5 | 0.95 | 89.11 | 0.930255 | 40.282576 | 0.95426 | 42.037145 | 383.7 |
