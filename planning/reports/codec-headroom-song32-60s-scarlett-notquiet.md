# codec headroom headroom-song32-60s-scarlett-notquiet

{"generated":"2026-11-11T13:06:07.167Z","tag":"headroom-song32-60s-scarlett-notquiet","seconds":60,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","clock":"real device \"Focusrite\" (wasapi-shared, 512 frames)","song":"32 stereo WAV stems x 70 s, EQ + compressor per track, reverb on 16","quiet":false,"cpus":20,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz"}

| Case | Played (s) | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak | rAF gaps > 50 ms (frames) | worst rAF gap ms | <video> frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| none | 60.022 | 0 | 0 | 0 | 0 | 0 | 0 (14906) | 6 | - |
| h264-proxy | 59.976 | 0 | 0 | 0 | 0 | 0.0149 | 1 (14897) | 67 | 1868 / 1 |
| utvideo-dec | 59.967 | 0 | 0 | 0 | 0 | 0.0184 | 0 (14906) | 5 | - |
| dnxhr-dec | 60.04 | 0 | 0 | 0 | 0 | 0.0217 | 0 (14906) | 10 | - |
