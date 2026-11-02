# Montage Maker 1.3.1

Release tag `v1.3.1`. A bug-fix and polish release on top of 1.3.0, built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.3.1.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.3.1 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" → "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists.

## Upgrading
- In the app: **About and updates → Check for updates → Download → Restart to install**. 1.3.0 offers 1.3.1 this way.
- Same app id, data folder, work and output folders as 1.3.0; settings, projects, Library, keys and jobs are kept. Projects stay in format version 4.

## What's new
- **Preview fits the window.** The whole picture is shown by default, with zoom. Zooming out near Fit snaps back to Fit.
- **Delete a panel, or make it see-through.**
  - **Delete panel…** (panel card, layout editing, Panel settings): from this scene only, or from every scene that uses the same layout. Its place shows the background; the other panels keep their place, size and settings. Its clips and the texts and overlays on it go with it (one undo step). Media files and Library items are never touched.
  - **Opacity 0–100%** (Advanced) and **Hide panel / Show panel** (Quick and Advanced): the panel's picture is laid over the background and gaps at that opacity, in the preview and the export alike. Its texts, overlays and sound don't change (Hide can also mute the panel in the mixer). Linked panels change together. A hidden panel isn't decoded at all, so exports get faster. Panel files exported on their own always show the panel fully.
- **Narrow windows and panels lay out cleanly.** Inserted-scene rows wrap (name on its own line, Remove always visible), labelled fields and descriptions shrink and wrap instead of widening the panel, and the top bar moves Mixer, Tutorial and the app name into the **⋯** menu before Export can be pushed off screen.

## Known limitations
- Everything listed for 1.3.0 and 1.2.0 still applies (unsigned builds, AMD and Intel encoders not hardware-tested, protection limits in `docs/SECURITY.md`).
- **1.2.x ignores panel opacity** and shows such panels fully. A deleted panel stays deleted there (the scene's layout is a custom layout without it).
- Downgrading after deleting a panel: the other panels keep their numbers, so a scene can have panels 1, 3 and 4. Older builds size their timeline rows by the number of panels and can fail to draw the timeline of such a project. Open a copy if you need to go back.
- The by-eye D2 comparison checklist (preview versus export, text editing, layouts, framing, backgrounds, stretching) is still pending use of the installed build.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
