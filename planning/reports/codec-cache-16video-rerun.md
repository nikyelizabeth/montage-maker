# codec headroom cache-16video-rerun

{"generated":"2026-11-11T13:36:30.164Z","tag":"cache-16video-rerun","seconds":30,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","clock":"null clock, realtime (debugNull 2)","song":"8 stereo WAV stems x 40 s, EQ + compressor per track, reverb on 4","quiet":false,"cpus":20,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz"}

| Case | Played (s) | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak | rAF gaps > 50 ms (frames) | worst rAF gap ms | <video> frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| none | 29.989 | 0 | 0 | 0 | 0 | 0.0092 | 0 (7706) | 5 | - |
| h264-16video | 30.011 | 0 | 0 | 0 | 0 | 0.0061 | 0 (3931) | 25 | 15695 / 0 |
