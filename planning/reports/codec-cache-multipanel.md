# codec headroom cache-multipanel

{"generated":"2026-11-11T13:35:01.815Z","tag":"cache-multipanel","seconds":30,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","clock":"null clock, realtime (debugNull 2)","song":"8 stereo WAV stems x 40 s, EQ + compressor per track, reverb on 4","quiet":false,"cpus":20,"cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz"}

| Case | Played (s) | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak | rAF gaps > 50 ms (frames) | worst rAF gap ms | <video> frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| none | 0.373 | 0 | 0 | 0 | 0 | 0 | 0 (7153) | 13 | - |
| h264-proxy | 29.595 | 0 | 0 | 0 | 0 | 0.0057 | 1 (7380) | 71 | 968 / 0 |
| h264-16video | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | - | TypeError: fetch failed
| utvideo-16dec | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | - | TypeError: fetch failed sync: TypeError: fetch failed open: {"error":"TypeError: fetch failed"}
