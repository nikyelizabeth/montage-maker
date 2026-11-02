# Montage Maker 1.3.2

Release tag `v1.3.2`. A bug-fix release on top of 1.3.1, built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.3.2.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.3.2 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" → "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists.

## Upgrading
- In the app: **About and updates → Check for updates → Download → Restart to install**. 1.3.0 and 1.3.1 offer 1.3.2 this way.
- Same app id, data folder, work and output folders as 1.3.1; settings, projects, Library, keys and jobs are kept. Projects stay in format version 4.

## What's fixed
- **HDR phone clips look right.** Videos recorded in HDR (HLG or HDR10, as most recent phones do) used to come out washed out and grey. They are now converted to normal (SDR) colour everywhere the app shows or uses them:
  - in exports (clips, video backgrounds and video overlays),
  - in the preview,
  - in thumbnails and Library hover previews,
  - in **Convert** (video to MP4, GIF to MP4, resize, video to GIF),
  - in **Split/Trim**: fast cuts are unchanged; precise cuts keep HDR when the chosen format can hold it (HEVC, ProRes, VP9, 10-bit H.264) and are converted to SDR otherwise.
  - HDR clips show an **HDR** badge on their media card.
  - Plain (SDR) clips are unaffected: their exports are identical to 1.3.1 and their cached pieces are reused.
- **Narrow panels:** unit labels such as "sec", "%" and "dB" stay on one line beside their field instead of turning vertical.
- **Narrow clip inspector:** the Filters controls (filter picker, strength, every Nth, chance, weights) wrap onto more rows instead of overflowing.

## Known limitations
- Everything listed for 1.3.1, 1.3.0 and 1.2.0 still applies (unsigned builds, AMD and Intel encoders not hardware-tested, protection limits in `docs/SECURITY.md`).
- **HDR export is not part of this release.** Exports are always SDR; HDR clips are converted into them.
- The first preview, thumbnail or export of an HDR clip takes a little longer while its converted copy is made (it is cached afterwards).
- With an NVIDIA (NVENC) HEVC precise cut, an HDR10 clip keeps its HDR colour tags but not its HDR10 brightness metadata.
- The by-eye checks (HDR clips in the preview and export, and the D2 comparison checklist) happen in normal use of the installed build.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
