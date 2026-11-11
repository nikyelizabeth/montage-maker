# codec headroom headroom-song8-60s-scarlett-notquiet

{"generated":"2026-11-11T13:00:20.852Z","tag":"headroom-song8-60s-scarlett-notquiet","seconds":60,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","clock":"real device \"Focusrite\" (wasapi-shared, 512 frames)","song":"8 stereo WAV stems x 70 s, EQ + compressor per track, reverb on 4","quiet":false,"cpus":20,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz"}

| Case | Played (s) | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak | rAF gaps > 50 ms (frames) | worst rAF gap ms | <video> frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| none | 60.004 | 0 | 0 | 0 | 0 | 0.009 | 0 (14904) | 5 | - |
| h264-proxy | 60.013 | 0 | 0 | 0 | 0 | 0.0037 | 1 (14893) | 71 | 1867 / 0 |
| utvideo-dec | 59.976 | 0 | 0 | 0 | 0 | 0.0072 | 0 (14908) | 5 | - |
| dnxhr-dec | 60.031 | 0 | 0 | 0 | 0 | 0.0136 | 0 (14845) | 13 | - |
