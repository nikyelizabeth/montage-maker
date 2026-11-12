# scrub latency

`{"generated":"2026-11-11T13:51:21.825Z","tool":"npm run cache:bench -- --part scrub","seconds":8,"frames":240,"fps":30,"rounds":3,"source":"testsrc2 1920x1080 + noise=alls=6:allf=t, FFV1 reference","quiet":false,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"node":"v24.17.0","ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","display":"960x540 CSS overlay in the app window","ua":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) MontageMakerDev/1.6.8 Chrome/156.0.8078.80 Electron/45.2.3 Safari/537.36"}`

| Path | Size | Pattern | n | median ms | p95 ms | max ms | exact frame | timeouts/skipped | extra |
|---|---|---|---|---|---|---|---|---|---|
| <video> H.264 proxy args 960x540 | 540p | forward | 90 | 3.1 | 4.8 | 8.1 | 90/90 | 0 | seeked 3.2/4.6 ms |
| <video> H.264 proxy args 960x540 | 540p | backward | 90 | 3.1 | 5.1 | 9.7 | 90/90 | 0 | seeked 2.8/6.9 ms |
| <video> H.264 proxy args 960x540 | 540p | random | 36 | 2.7 | 5 | 6.2 | 34/36 | 2 (2 of them on 2 repeat targets = same frame) | seeked 2.9/5.4 ms |
| <video> H.264 proxy args 960x540 | 540p | drag | 180 | 3.1 | 4.8 | 6.9 | - | 0 skipped (100% shown) | final frame shown 3/3, settle median 3.5 ms |
| <video> H.264 proxy args 1920x1080 | 1080p | forward | 90 | 2.9 | 4.9 | 6.5 | 90/90 | 0 | seeked 3.1/3.8 ms |
| <video> H.264 proxy args 1920x1080 | 1080p | backward | 90 | 3 | 4.9 | 6.1 | 90/90 | 0 | seeked 2.9/3.6 ms |
| <video> H.264 proxy args 1920x1080 | 1080p | random | 36 | 2.9 | 4.5 | 4.9 | 34/36 | 2 (2 of them on 2 repeat targets = same frame) | seeked 3.4/4.4 ms |
| <video> H.264 proxy args 1920x1080 | 1080p | drag | 180 | 3.5 | 5.1 | 6 | - | 0 skipped (100% shown) | final frame shown 3/3, settle median 3.1 ms |
| MMFC zstd-1 yuv420p 960x540 (VideoFrame I420 + drawImage) | 540p | forward | 90 | 6.9 | 26.9 | 31.9 | 90/90 | 0 | fetch 4.6/23.8 ms, server read+decompress 1.6 ms, draw 0.4 ms |
| MMFC zstd-1 yuv420p 960x540 (VideoFrame I420 + drawImage) | 540p | backward | 90 | 6.7 | 26.8 | 32.4 | 90/90 | 0 | fetch 4.3/23.9 ms, server read+decompress 1.6 ms, draw 0.4 ms |
| MMFC zstd-1 yuv420p 960x540 (VideoFrame I420 + drawImage) | 540p | random | 36 | 6.7 | 22.7 | 32.2 | 36/36 | 0 (0 of them on 2 repeat targets = same frame) | fetch 4.4/22.1 ms, server read+decompress 1.5 ms, draw 0.3 ms |
| MMFC zstd-1 yuv420p 960x540 (VideoFrame I420 + drawImage) | 540p | drag | 180 | 8.2 | 28.8 | 35.1 | - | 0 skipped (100% shown) | final frame shown 3/3, settle median 5.9 ms |
| MMFC zstd-1 rgba 960x540 (putImageData) | 540p | forward | 90 | 13.5 | 29.5 | 36 | 90/90 | 0 | fetch 10.8/26.5 ms, server read+decompress 4.2 ms, draw 0.4 ms |
| MMFC zstd-1 rgba 960x540 (putImageData) | 540p | backward | 90 | 14.7 | 35.6 | 38.4 | 90/90 | 0 | fetch 12.1/32.5 ms, server read+decompress 4.5 ms, draw 0.5 ms |
| MMFC zstd-1 rgba 960x540 (putImageData) | 540p | random | 36 | 11.4 | 28 | 35.7 | 36/36 | 0 (0 of them on 2 repeat targets = same frame) | fetch 9.7/26.5 ms, server read+decompress 4 ms, draw 0.4 ms |
| MMFC zstd-1 rgba 960x540 (putImageData) | 540p | drag | 180 | 13.4 | 33.5 | 41 | - | 0 skipped (100% shown) | final frame shown 3/3, settle median 12.4 ms |
| MMFC zstd-1 yuv420p 1920x1080 (VideoFrame I420 + drawImage) | 1080p | forward | 90 | 14.1 | 32.4 | 34.9 | 90/90 | 0 | fetch 11.1/30.6 ms, server read+decompress 3 ms, draw 1.1 ms |
| MMFC zstd-1 yuv420p 1920x1080 (VideoFrame I420 + drawImage) | 1080p | backward | 90 | 11.6 | 31.9 | 36 | 90/90 | 0 | fetch 9.7/29.6 ms, server read+decompress 2.8 ms, draw 1 ms |
| MMFC zstd-1 yuv420p 1920x1080 (VideoFrame I420 + drawImage) | 1080p | random | 36 | 11.6 | 27.2 | 31.8 | 36/36 | 0 (0 of them on 2 repeat targets = same frame) | fetch 9.9/24.5 ms, server read+decompress 2.8 ms, draw 1.1 ms |
| MMFC zstd-1 yuv420p 1920x1080 (VideoFrame I420 + drawImage) | 1080p | drag | 180 | 12.6 | 30.1 | 38.3 | - | 0 skipped (100% shown) | final frame shown 3/3, settle median 13.7 ms |
| MMFC zstd-1 rgba 1920x1080 (putImageData) | 1080p | forward | 90 | 32.3 | 48.3 | 53.5 | 90/90 | 0 | fetch 29.6/46.7 ms, server read+decompress 15.2 ms, draw 1.4 ms |
| MMFC zstd-1 rgba 1920x1080 (putImageData) | 1080p | backward | 90 | 32 | 50.6 | 52.9 | 90/90 | 0 | fetch 28.7/48 ms, server read+decompress 14.9 ms, draw 1.4 ms |
| MMFC zstd-1 rgba 1920x1080 (putImageData) | 1080p | random | 36 | 32.5 | 46.7 | 49 | 36/36 | 0 (0 of them on 2 repeat targets = same frame) | fetch 29.9/44.7 ms, server read+decompress 14.7 ms, draw 1.3 ms |
| MMFC zstd-1 rgba 1920x1080 (putImageData) | 1080p | drag | 180 | 32 | 50 | 81.9 | - | 0 skipped (100% shown) | final frame shown 3/3, settle median 30.8 ms |
