# Montage Maker 1.1.0

Release tag `v1.1.0`. Built with `npm run dist:stable` (stable channel), which produces:
- `Montage Maker Setup 1.1.0.exe`: installer for the current user only (no administrator rights), with a choice of folder.
- `Montage Maker 1.1.0 win-x64.zip`: the same app unpacked; extract it anywhere and run `Montage Maker.exe`.

Both are unsigned, so Windows SmartScreen warns on first launch ("More info" → "Run anyway"). The app uses the default Electron icon.

## Data and folders
- Settings, caches, jobs and recovery data: `%APPDATA%\Montage Maker Stable`. This is a new, empty folder: nothing is copied or migrated from earlier versions, and the earlier `%APPDATA%\Montage Maker` folder is neither read nor changed. Move projects or settings over yourself if you want them.
- Temporary work: `%TEMP%\montage-maker-work-stable`. Default output: `Videos\Montage Maker`.
- The installed app and the zip share this data folder (and the projects, caches and jobs in it).
- Uninstalling removes the program and its shortcuts and keeps the data folder, exports and projects.
- Project files from earlier versions open normally; they are upgraded when opened, and a copy of the old file goes to the data folder's `backups` before the first save over it.
- Development builds are "Montage Maker Dev" with their own app id, data, work and output folders; they can't replace or share data with this installation.

## What's new
- Effects with scopes: filters, transitions and overlays set for the whole montage, a scene, a panel in a scene or a single clip, each inheriting, overriding or off, with a badge saying where a value comes from. Random and cycling choices are saved, so they stay the same through saving, reopening, undo and unrelated edits; Reshuffle changes them on purpose.
- Nine filters with strength (contrast + sharpen, colour boost, sepia, inverted, vignette, B&W high contrast, warm, cool, chromatic aberration), as single looks, stacks, random pools or cycles, optional flashing (off by default, with a warning), and whole-frame looks per scene.
- Ten transitions: hard cut, cross-dissolve, fade through colour, spiral, pulse zoom, radial wipe, breathe, tunnel, luma wipe, inverse luma wipe, with pools, weights, every-Nth, chance and no-repeat. Too-long transitions play as cuts and never move anything in time.
- Eleven overlay presets drawn by the app (hearts, spirals, colours, Hypnotique, 5D, rainbow, twist, circles, colour rain, old VHS, lens flares), on the whole frame, a panel or one clip, with blend modes, rules that repeat them inside panels, and masking of whole-frame layers over chosen clips.
- Quick and Advanced effect controls with samples, multi-clip editing and "apply to all occurrences".
- Titles for files, tracks, clips and music pieces, shown everywhere and searchable, without touching file names or invalidating caches.
- Mixer: levels, mute and solo, EQ (basic and advanced views, presets), optional loudness normalization and limiter, meters, and a listening volume that never changes the export.
- Sound quality choices for exports and Convert (AAC, Opus, FLAC, PCM, MP3; bitrate, rate, depth, channels); Convert accepts audio files and writes M4A, MP3, WAV or FLAC.
- Export in equal parts: the montage is composed once and cut on frames into files that differ by at most one frame, with sample-exact sound, resumable part by part.
- An export estimate in the toolbar (time, size, disk space), the same figure as the export dialog.
- Split / Trim: cut any video or audio file into equal parts, every N seconds, at markers, or extract ranges. Fast mode copies without re-encoding (cuts move to keyframes and the table says by how much); Precise mode re-encodes for exact cuts. Streams and subtitles can be chosen; originals are never changed.

## Tested
- Developed and tested on one PC: Windows 11, Intel Core i9-10900K, NVIDIA GeForce RTX 4080, with the bundled FFmpeg 6.1.1. NVENC and the CPU encoders were used; the fallback from a failing hardware encoder to the CPU was triggered with a test switch.
- 165 automated tests; stage-by-stage checks recorded in `docs/HANDOFF.md`, including a project made of copies of real phone and camera videos, photos (HEIC and JPEG) and music, preview against export comparisons, fractional and variable frame rates, cancel / retry / resume, low disk space and name collisions.
- The packaged build was tested from the extracted zip and from a silent install into a disposable folder (isolated data in both): version, window title, an export with overlays and transitions (identical output from both), Split / Trim Fast and Precise, HEIC thumbnails, hardware detection; then uninstalled. The development package was installed beside it, ran at the same time under its own name, and was uninstalled too.

## Known limitations
- Unsigned builds (SmartScreen warning); default icon. No automatic updates.
- AMD (AMF) and Intel (Quick Sync) encoders are supported in the code but were not tested on AMD or Intel hardware.
- The installer's folder page was not clicked through by hand in testing; the folder choice was tested with a silent install (`/D=`).
- An export of a From/To range prepares every clip of the montage first, so a short range of a long project takes about as long to prepare as the whole.
- The export dialog offers whole-number frame rates only (24, 25, 30, 50, 60). 29.97 and 23.976 fps work in projects edited by hand.
- Split / Trim Fast copies of MKV / WebM with B-frames start a few hundredths of a second after 0 (picture, sound and subtitles together). Variable-frame-rate pieces are checked by length rather than frame count. Picture subtitles (PGS, DVD) were not tested.
- Some estimates are rough: MP3 re-encodes ran about twice as long as estimated; with everything cached, a split export's middle figure was far too high. Estimates improve after a few runs on the same computer.
- Other limits: at most 2,000 equal parts per export; the preview plays the sound of the first 16 panels (the export has all).
- Effect rules are not validated when a project opens; an unknown transition kind in a hand-edited file plays as a cross-dissolve.
- More detail, with measurements, in the "Unresolved issues" section of `docs/HANDOFF.md`.
