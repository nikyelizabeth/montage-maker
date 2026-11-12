# codec headroom headroom-60s-notquiet

{"generated":"2026-11-11T12:35:38.586Z","tag":"headroom-60s-notquiet","seconds":60,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","clock":"null clock, realtime (debugNull 2)","cpus":20,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz"}

| Case | Played (s) | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak | rAF gaps > 50 ms (frames) | worst rAF gap ms | <video> frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| none | 59.979 | 0 | 0 | 0 | 0 | 0.0047 | 0 (14909) | 5 | - |
| h264-proxy | 60.011 | 0 | 0 | 0 | 0 | 0.0023 | 1 (14897) | 75 | 1868 / 2 |
| utvideo-dec | 59.963 | 0 | 0 | 0 | 0 | 0.0009 | 0 (14901) | 10 | - |
| dnxhr-dec | 60.021 | 0 | 0 | 0 | 0 | 0.0005 | 0 (14906) | 10 | - |
