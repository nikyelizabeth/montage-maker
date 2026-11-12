# Self-built FFmpeg / ffprobe (Windows)

Binaries are produced by `npm run build:ffmpeg` into `artifacts/ffmpeg/bin/` and
copied here for packaging (`extraResources` → `resources/ffmpeg/`).

Do not commit `.exe` / `.dll` outputs. Release packaging must run `build:ffmpeg`
first so this folder (or `artifacts/ffmpeg/bin`) contains:

- `ffmpeg.exe`, `ffprobe.exe`
- runtime DLLs bundled by the build script (`libvpl-2.dll`, and MinGW C++/pthread
  helpers when not fully static)

Corresponding source: `npm run ffmpeg:source` →
`artifacts/ffmpeg/source/montage-mirage-ffmpeg-*-corresponding-source.tar.gz`
(see `planning/reports/LEGAL-ffmpeg-source-asset.md`).
