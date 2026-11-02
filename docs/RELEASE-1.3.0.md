# Montage Maker 1.3.0

Release tag `v1.3.0`. Built from `master` with `npm run dist:stable` (stable channel), which produces in `dist\`:
- `Montage-Maker-Setup-1.3.0.exe` (+ `.blockmap`) and `latest.yml`: the installer (current user only, choice of folder) and the update metadata the app's updater reads.
- `Montage Maker 1.3.0 win-x64.zip`: the same app unpacked (not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" → "Run anyway"). The app uses the default Electron icon. The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists.

## Upgrading
- **1.2.0 → 1.3.0 is a manual install**: run the 1.3.0 installer over 1.2.0 (1.2.0 has no updater). Later versions update in the app (About → Check for updates → Download → Restart to install).
- Same app id, data folder (`%APPDATA%\Montage Maker Stable`), work and output folders as 1.2.0; settings, projects, Library, keys and jobs are kept. Nothing is imported or moved.
- Projects made in 1.2.0 open as before. A project that uses the new backgrounds, free-form scenes or stretched scenes is saved in a newer format; 1.2.0 can't use its background files (see limitations).
- Development builds ("Montage Maker Dev") keep their own identity and data.

## What's new
- **Hover previews** (D1): hover a file, clip or effect to see what it looks like without opening it.
- **Text and preview editing** (D2):
  - Texts can repeat on a schedule, long scripts are fitted and split into parts, and text can scroll.
  - A Texts band in the timeline: drag, trim, split and sync text blocks.
  - Edit in the preview itself: select panels, add text and edit it in place, drag texts and overlays with snapping, nudging, Esc and Reset position, and layer order.
  - Drop media (from Media or the Library) on a preview panel to replace its clip, or with Shift insert before it.
  - Framing mode: pan and zoom a clip's crop right in the preview.
  - Layout editing mode: move and resize a scene's panels in the preview.
  - Shared text and editing behaviour across Quick, Advanced and the preview.
- **Backgrounds, free-form scenes and stretching**:
  - A scene or the whole project can have a background that is a colour, several colours, or a picture/video (with sound and a mixer strip), shown behind and through panels, with a Backgrounds band.
  - Free-form scenes you insert and arrange yourself.
  - Stretch a scene on the timeline; later scenes, texts and overlays follow (roll), with an Overlays band.
- **In-app updates**: About shows the version and channel (stable / preview); Check for updates, Download (verified against the published checksum) and Restart to install. Restart is refused while a job runs, the Library is busy or the open project has unsaved changes.
- **Smaller additions**: a Home page with your display name and sign-in a different way (PIN, password, master password, recovery key); renaming projects; adding files to a panel from the added-files bar; Jobs archive and cleanup; output presets for ultrawide (32:9, 21:9), custom resolution up to 8192, 50/120 fps and 144/240 fps (Advanced Mode), with encoder size limits explained (hardware H.264 stops at 4096 a side; HEVC/AV1 or the CPU are offered).

## Known limitations
- Everything listed for 1.2.0 still applies (unsigned builds, AMD and Intel encoders not hardware-tested, rough estimates in some cases, protection limits in `docs/SECURITY.md`).
- Downgrading: a project with background files edited in 1.2.0 loses them, and 1.2.0 ignores fixed (stretched) scenes. Open a copy if you need to go back.
- Preview vs export: small colour differences remain (clip dissolves on photos up to about 12–18/255; about 7/255 from colour conversion); zoom transitions and blend modes differ slightly at extreme colours.
- Not checked by eye yet: an export of an edited scene layout compared with the preview; free-form scenes in Quick; mixer and background behaviour with locked protected media; other DPI scales; screen readers; touch.
- Not hand-checked before release: preview-versus-export agreement for text in split exports, preview text editing, edited layouts, framing, backgrounds and scene stretching were covered by automated tests and the in-app test harness, but the owner's by-eye comparison checklist was deferred to normal use of the installed build.
- The preview mixes at most 16 panel channels; a media background that meets a scene transition together with an item transition shows its base colour for those frames.
- Equal parts exports are limited to 2,000; hardware encoders other than NVENC are untested.
- Full list, with measurements: "Unresolved issues" in `docs/HANDOFF.md`.

## Tested
- Developed and tested on one PC: Windows 11, Intel Core i9-10900K, NVIDIA GeForce RTX 4080, bundled FFmpeg 6.1.1.
- 484 automated tests and typecheck; stage-by-stage checks in `docs/HANDOFF.md`; QA passes on D2 §22 and the backgrounds part with no blockers.
- Installer SHA-256: `802AFC0F4A8EBA5FE43390A7A3B45915DA1AF3E0839243DC584F2D18B42154E5` (`Montage-Maker-Setup-1.3.0.exe`, released 2026-11-02).
