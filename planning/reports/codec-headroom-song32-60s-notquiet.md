# codec headroom headroom-song32-60s-notquiet

{"generated":"2026-11-11T12:50:53.133Z","tag":"headroom-song32-60s-notquiet","seconds":60,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","clock":"null clock, realtime (debugNull 2)","song":"32 stereo WAV stems x 70 s, EQ + compressor per track, reverb on 16","quiet":false,"cpus":20,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz"}

| Case | Played (s) | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak | rAF gaps > 50 ms (frames) | worst rAF gap ms | <video> frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| none | 60.016 | 0 | 0 | 0 | 0 | 0.0167 | 0 (14908) | 5 | - |
| h264-proxy | 60.021 | 0 | 0 | 0 | 0 | 0.0697 | 1 (14893) | 79 | 1868 / 2 |
| utvideo-dec | 59.995 | 0 | 0 | 0 | 0 | 0.0136 | 0 (14905) | 6 | - |
| dnxhr-dec | 59.984 | 0 | 0 | 0 | 0 | 0.0688 | 0 (14905) | 6 | - |
