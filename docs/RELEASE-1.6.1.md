# Montage Maker 1.6.1

Release tag `v1.6.1`. A feature and fix release on top of 1.6.0, built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.6.1.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.6.1 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" -> "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists. The checksum shows the file was not damaged; it does not show who published it.

## Upgrading
- In the app: **About and updates -> Check for updates -> Download -> Restart & Install Now**. 1.6.0 offers 1.6.1 this way.
- Same app id and folders as 1.6.0. Your projects, autosaves, Libraries, profiles, credentials, settings, browser data and layouts are kept.
- Projects stay in the same format. Panel backgrounds and split backgrounds added in this release are stored in the project; open a copy if you want to open it in an older build.

## What's new

### Redesigned interface
- **Compact, professional header and menu bar:** File, Edit, Trim, Timeline, Clip, View, Playback, Media, AI, Tools, Security, Window, Help. Dark title bar.
- **Contextual toolbars** that you can customise.
- **Command Search** (Ctrl+Shift+P) to find and run any command.
- **Startup window state per profile:** first run opens full screen; later runs restore the last state, or you can choose an "Always" option.
- **Intelligent placement of detached windows**, and **compact redocking placeholders** when a panel is popped out.
- **Workspace presets.**

### Panels and backgrounds
- Panels can be **duplicated, reordered** (bring forward / send backward), given **borders, rounded corners and shadows**, and their own **backgrounds** (colour, image or video).
- Backgrounds can sit **side by side** (Split background: halves, thirds, 2x2, or matching the panel layout), each with its own media, fit and opacity.
- Adding media to a panel now says clearly whether it changes **this clip, this scene, or the whole panel**, in the right-click menu and when dropping files.

### Browser
- **Fixed Extract & Convert:** the dialog was hidden behind the page area (the page showed "The page is hidden while a menu or dialog is open"). It now opens in front, focused, in the window you right-clicked in (also the pop-out Browser), and asks what to make: keep the original, MP4, WebM, MOV, GIF, MP3/M4A/WAV/FLAC, or PNG/JPEG/WebP for photos, with quality, size, destination and file name. It remembers your last choice. "Extract & Convert selected" in Media on this page uses the same dialog.
- Extract & Convert, Download and Download to Library **never block the app:** the format dialog belongs to the Browser area only (Montage, Library, Timeline and other windows stay usable while it is open), and starting runs as a background job with progress in the Jobs tab.
- The Browser can **open several windows**; move tabs between them (right-click or drag), open links in a new window.

### Pictures
- **WebP** pictures (lossy, lossless, with transparency) now export on every PC instead of failing with "cannot read .webp". An **animated WebP** plays in Preview and export like an animated GIF (converted once, kept in the cache). TIFF files with unusual compression are read. Pictures the app can't read (JPEG XL, icons, SVG, RAW) are named when you import them.
- **Pictures with transparency** (PNG, WebP, GIF) now export the way Preview shows them: the see-through parts show the panel's background instead of turning solid black or a wrong colour.

## Known limitations
- Everything listed for 1.6.0 and earlier still applies (unsigned builds, AMD and Intel encoders not hardware-tested, local AI limits, protection limits in `docs/SECURITY.md`), except the items this release addresses.
- **Multi-monitor behaviour** (detached-window placement, restoring window state when a monitor is missing or its layout changed) was not tested on real multi-monitor hardware beyond what the test instance allows. If a window opens off-screen, use Window -> reset layout / a workspace preset.
- **Windows only.** macOS and Linux behaviour (title bar, menus, window state) is not tested.
- Not every redesigned screen was checked by eye on every display scale or DPI setting.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
