# codec headroom headroom-song-smoke

{"generated":"2026-11-11T12:40:56.856Z","tag":"headroom-song-smoke","seconds":10,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","clock":"null clock, realtime (debugNull 2)","song":"8 stereo WAV stems x 20 s, EQ + compressor per track, reverb on 4","quiet":false,"cpus":20,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz"}

| Case | Played (s) | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak | rAF gaps > 50 ms (frames) | worst rAF gap ms | <video> frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| none | 9.973 | 0 | 0 | 0 | 0 | 0.0077 | 0 (2905) | 5 | - |
| h264-proxy | 10.032 | 0 | 0 | 0 | 0 | 0.008 | 1 (2886) | 100 | 368 / 2 |
| utvideo-dec | 9.979 | 0 | 0 | 0 | 0 | 0.0066 | 0 (2908) | 10 | - |
| dnxhr-dec | 9.984 | 0 | 0 | 0 | 0 | 0.0064 | 0 (2908) | 4 | - |
