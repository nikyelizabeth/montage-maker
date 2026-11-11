# codec headroom headroom-song8-60s-notquiet

{"generated":"2026-11-11T12:45:45.462Z","tag":"headroom-song8-60s-notquiet","seconds":60,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","clock":"null clock, realtime (debugNull 2)","song":"8 stereo WAV stems x 70 s, EQ + compressor per track, reverb on 4","quiet":false,"cpus":20,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz"}

| Case | Played (s) | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak | rAF gaps > 50 ms (frames) | worst rAF gap ms | <video> frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| none | 59.968 | 0 | 0 | 0 | 0 | 0.0099 | 0 (14817) | 13 | - |
| h264-proxy | 59.984 | 0 | 0 | 0 | 0 | 0.006 | 1 (14898) | 67 | 1868 / 1 |
| utvideo-dec | 60.032 | 0 | 0 | 0 | 0 | 0.0043 | 0 (14903) | 8 | - |
| dnxhr-dec | 59.973 | 0 | 0 | 0 | 0 | 0.0042 | 0 (14906) | 9 | - |
