# codec:bench audio

{"generated":"2026-11-11T00:12:08.036Z","set":"audio","size":null,"fps":30,"seconds":60,"ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","cpu":"Intel(R) Core(TM) i9-10900K CPU @ 3.70GHz","threads":20,"source":"sine 220+331 Hz + pink noise, 48k stereo f32"}

| Encoder | OK | Encode ms | Bytes | kbps |
|---|---|---|---|---|
| AAC (FFmpeg native) 320k | yes | 4265 | 1743507 | 232 |
| Opus libopus 192k | yes | 627 | 1116194 | 149 |
| FLAC level 5 | yes | 215 | 5700187 | 760 |
| MP3 libmp3lame 320k | yes | 601 | 2401965 | 320 |
| AC-3 640k | yes | 251 | 4800000 | 640 |
| WAV PCM 24-bit | yes | 153 | 17280102 | 2304 |
| Opus in MP4 (non-standard profile, playback compat untested) | yes | 627 | 1121226 | 149 |
