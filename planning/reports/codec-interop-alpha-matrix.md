# codec:interop --alpha-matrix alpha-matrix

{"generated":"2026-11-11T12:28:56.686Z","tag":"alpha-matrix","ffmpeg":"vendor\\ffmpeg\\ffmpeg.exe","electron":"C:\\Users\\nickh\\Projects\\montage-maker-dev\\node_modules\\electron\\dist\\electron.exe","versions":"Electron 45.2.3, Chromium 156.0.8078.80","background":"0x4060a0"}

First frame, 64x36 area average, mean abs RGB diff 0-255 (max per channel in brackets). Floor of this method ~0.5-1 (the BT.709-tagged export row: correct conversion + tag, Chromium vs RGB truth); the ~6 floor of codec:interop applies only to Chromium-vs-FFmpeg-decode comparisons.

| Compared | Against | Mean diff (max) |
|---|---|---|
| Preview: app alpha proxy over background (Chromium) | truth (RGB overlay) | 0.99 (max 7) |
| Export (untagged x264, as shipped) shown in Chromium | truth (RGB overlay) | 7.56 (max 21) |
| **Preview (app alpha proxy) vs export shown in Chromium** | same app, same frame | 8.09 (max 21) |
| Export decoded by FFmpeg with BT.601 | truth | 4.94 (max 58) |
| Export decoded by FFmpeg with BT.709 | truth | 10.12 (max 62) |
| Preview: candidate BT.709-converted + tagged alpha proxy (Chromium) | truth | 2.11 (max 9) |
| Candidate 709 proxy preview vs untagged export in Chromium | same frame | 9.11 (max 21) |
| Export with BT.709 tags (reference, not shipped) shown in Chromium | truth | 0.51 (max 4) |
| Opaque RGB source, app x264 proxy (untagged) in Chromium | opaque truth | 8.36 (max 40) |
