# codec:interop --alpha-matrix alpha-matrix-bg-c08040

{"generated":"2026-11-11T12:28:44.067Z","tag":"alpha-matrix-bg-c08040","ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","electron":"C:\\Users\\nickh\\Projects\\montage-maker-dev\\node_modules\\electron\\dist\\electron.exe","versions":"Electron 45.2.3, Chromium 156.0.8078.80","background":"0xc08040"}

First frame, 64x36 area average, mean abs RGB diff 0-255 (max per channel in brackets). Method floor ~6 (3514ec calibration: Chromium vs FFmpeg on the same tagged file).

| Compared | Against | Mean diff (max) |
|---|---|---|
| Preview: app alpha proxy over background (Chromium) | truth (RGB overlay) | 0.98 (max 7) |
| Export (untagged x264, as shipped) shown in Chromium | truth (RGB overlay) | 7.54 (max 22) |
| **Preview (app alpha proxy) vs export shown in Chromium** | same app, same frame | 8.08 (max 22) |
| Export decoded by FFmpeg with BT.601 | truth | 4.74 (max 58) |
| Export decoded by FFmpeg with BT.709 | truth | 10.26 (max 58) |
| Preview: candidate BT.709-converted + tagged alpha proxy (Chromium) | truth | 1.79 (max 9) |
| Candidate 709 proxy preview vs untagged export in Chromium | same frame | 8.87 (max 22) |
| Export with BT.709 tags (reference, not shipped) shown in Chromium | truth | 0.41 (max 3) |
| Opaque RGB source, app x264 proxy (untagged) in Chromium | opaque truth | 8.36 (max 40) |
