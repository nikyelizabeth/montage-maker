# cache:bench share-540p

`{"generated":"2026-11-11T13:31:25.136Z","part":"share","size":"960x540","fps":30,"seconds":10,"frames":300,"noise":6,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","node":"v24.17.0","zstd":true,"crc32":true,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"ramGB":32}`

| Candidate | ok | wallMs | outFps | cores | cpuS | maxRssMB |
|---|---|---|---|---|---|---|
| 16 independent decodes, offsets i*0.25 s (separate inputs) | true | 1084 | 138.3 | 6.43 | 5.31 | 922 |
| 1 decode + split 16, same offset (today's export per scene) | true | 435 | 344.7 | 6.19 | 2.39 | 127 |
| 1 decode + split 16, offsets i*0.25 s (frames held in graph = decoded-frame cache) | true | 161 | 930.8 | 6.02 | 0.73 | 91 |
| 1 decode, loop: first 1 s decoded once and repeated 5x per panel via loop filter (segment cache) | true | 76 | 1965.2 | 2.45 | 0.09 | 84 |
| 16 independent decodes of the same 1 s loop, each looped 5x (-stream_loop 4) | true | 703 | 213.2 | 4 | 1.77 | 909 |
