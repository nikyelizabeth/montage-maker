# Montage Maker 1.4.1

Release tag `v1.4.1`. A feature release on top of 1.4.0, built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.4.1.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.4.1 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" -> "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists.

## Upgrading
- In the app: **About and updates -> Check for updates -> Download -> Restart to install**. 1.4.0 offers 1.4.1 this way.
- Same app id, data folder, work and output folders as 1.4.0; settings, projects, Library, keys and jobs are kept. Projects stay in format version 4.
- Security settings are migrated on first start (see Security below). Going back to an older build after that is not supported.

## What's new

### Security
- **Argon2id** protects new locks, with a calibrated cost.
- **PIN attempt limit** and **4 to 8 digit PINs**. A **password is required after 8 hours** locked.
- **Decoy access:** a second, blank workspace opened by a separate code.
- **Project auto-close** and a **persistent Lock** that survives restarts.
- **Encrypted security log** and a **failed-attempt alert** when you next unlock.
- **Section locks** for the Library and for Jobs.

### Background work
- **Tray:** hide the app to the tray and restore it. Choose what happens when you close the window while work is running.
- **Finish actions:** when jobs end, do nothing, open the folder or Library, quit, or sleep (with a countdown you can cancel).
- **Keep awake** while jobs run.
- **Export completion choice** (open, show, close the project, and so on).

### About
- **About** lists licences of the bundled components, and the updater was re-verified.

### Extract and Convert
- **DASH (`.mpd`) streams** are supported.
- **Separate HLS audio** is saved with the picture.
- **From/To range** with **fast or precise cut**.

### Timeline and preview
- **Collapse whole scenes.**
- **Full-size frame capture while playing.**
- **Use panel as thumbnail.**

### HDR
- **HDR sources are tone-mapped correctly** in the preview, thumbnails and exports.
- **Opt-in HDR export** (HLG or PQ) with a **5 second sample** to check before the full export.

### Operation layer (new, not yet checked by eye)
- Project and Library changes go through **typed, checked operations**. They are **undoable as one step**, ask for **approval** when risky, and leave a **content-free audit trail**. Library batches carry their own inverses.

### Media indexing (new, not yet checked by eye)
- **Automatic local analysis:** shots, brightness, loudness, silence and sound activity. It runs as part of preparation, is stored with the item (encrypted in protected folders), and is **searchable from the Library**, with status and controls. Nothing leaves your computer.

## Known limitations
- Everything listed for 1.4.0 and earlier still applies (unsigned builds, AMD and Intel encoders not hardware-tested, protection limits in `docs/SECURITY.md`), except the items this release addresses.
- **Extraction:** DASH multi-period and live streams, DASH with a nonzero start offset or gaps in its timeline, and non-AES-128 encryption are not supported. From/To applies to all selected items alike. Extraction jobs are not kept across a restart. DRM is refused.
- **HDR export:** NVENC PQ output is encoded with x265 instead, PQ with AV1 is refused, and HDR clips that use looks or filters are limited to SDR. The benchmark stays SDR. The HDR sample is not opened automatically (find it in Jobs).
- **Background work:** protected jobs always pause on Lock (running them while locked is not built). Quit and sleep finish actions need every job done, with none paused, failed or cancelled.
- **Security:** area lock events are not in the security log; the decoy is a blank project with no file operations. Job controls and media thumbnails are not gated by the Jobs and Library section locks.
- **Operation layer and media indexing are new and have not been checked by eye in the app.** Their logic is covered by tests only.
- **Not yet checked by eye:** idle or sleep lock while enabling encryption, pop-out windows with a locked Library, and the D2 comparison checklist. These happen in normal use of the installed build.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
