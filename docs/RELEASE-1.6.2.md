# Montage Maker 1.6.2

Release tag `v1.6.2`. An interface cleanup and feature release on top of 1.6.1, built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.6.2.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.6.2 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" -> "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists. The checksum shows the file was not damaged; it does not show who published it.

## Upgrading
- In the app: **About and updates -> Check for updates -> Download -> Restart & Install Now**. 1.6.1 offers 1.6.2 this way.
- Same app id and folders as 1.6.1. Your projects, autosaves, Libraries, profiles, credentials, settings, browser data and layouts are kept.
- Projects stay in the same format and old projects open and behave the same. Open a copy if you want to open a project in an older build.

## What's new

### Interface cleanup
- **Themes and accents** with design tokens; text contrast checked against the AA level across all themes and accents.
- **Header, menus and toolbar** refined: the 1.6.1 header, named menus, workspace tabs, contextual toolbar, Command Search and 5-step Quick bar are kept. Controls that moved are still reachable.
- **Home / Project Hub** with project types and a startup preference. One project can have several workspace modes; the studio switcher keeps a layout per studio.
- **Selection-aware Inspector:** it shows the properties of what you select (panel, scene, text, overlay, audio, background, Library item), with scope labels (this clip, scene or panel), inherited/local markers, reset to inherited and folded long sections. Export settings now live in the Export step and dialog; the Inspector keeps a summary and a link.
- **Quick mode** steps and looks, with a reversible overwrite warning.
- **Empty states** for Library, Timeline and Jobs; a save-state tooltip; "Find missing files" from export checks.
- **Detached windows** have parity with docked panels and are remembered per workspace.

### Media and Library
- **Larger, responsive Media cards** with four views and a size slider; grouped Media toolbar (Import, Find, Manage); thumbnails load through a bounded, cancellable queue (checked with 5,000 items).
- **Library:** folder tree, breadcrumbs, Copied/Linked source badges, selection action bar and details, keyboard access to items.
- **Source-media player:** double-click an item in Library or Project Media to play it, docked or detached. Add to timeline, assign, mark In/Out, Split/Trim, capture a frame, set a thumbnail, send to Library, show in folder and properties.

### Browser
- **Google** is the default search and homepage; the search engine is selectable.
- **Media previews**, **Private Browsing** and a browsing-history log.

### Name
- The outward-facing name is now **Montage Mirage** in display strings. The app id, folders and files keep their existing names, so nothing moves on disk.

### Fixes
- Private extraction, player lock, history and studio-switch fixes found in QA.
- Library card names no longer clip at display scale 200%; decoy profiles show empty Library and Browser states; a rejected Library read no longer shows the empty state.
- Music/Combined entries stay hidden while the music studio is off.

## Known limitations
- Everything listed for 1.6.1 and earlier still applies (unsigned builds, AMD and Intel encoders not hardware-tested, local AI limits, protection limits in `docs/SECURITY.md`), except the items this release addresses.
- **Multi-monitor behaviour** (detached-window placement, restoring window state when a monitor is missing) was not tested on real multi-monitor hardware. If a window opens off-screen, use Window -> reset layout / a workspace preset.
- **Windows only.** macOS and Linux behaviour is not tested.
- Not every redesigned screen was checked by eye on every display scale or DPI setting; the main screens were checked at 1280x720, 1920x1080 and 150%/200% scale.
- The music studio and DAW windows are not part of this release; their entries are hidden or disabled.
- The "Montage Mirage" name changes display text only; installer file names, the app id and data folders still use the existing names.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
