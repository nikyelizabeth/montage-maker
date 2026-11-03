# Montage Maker 1.4.0

Release tag `v1.4.0`. A feature release on top of 1.3.2, built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.4.0.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.4.0 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" -> "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists.

## Upgrading
- In the app: **About and updates -> Check for updates -> Download -> Restart to install**. 1.3.x offers 1.4.0 this way.
- Same app id, data folder, work and output folders as 1.3.2; settings, projects, Library, keys and jobs are kept. Projects stay in format version 4.

## What's new

### Workspaces in several windows
- **Pop out panels.** Send the Timeline, Properties (and each of its large sections), Media/Music, Mixer, Jobs and the Browser to their own windows (the pop-out button in a panel or section header; Advanced view). Put them on a second monitor; **Dock back** returns them. View menu: Dock all windows, Reset workspace, Remember pop-outs.
- **Panel monitors.** Open a window that shows one montage panel's content, at full, half or quarter quality. A limit on how many can be open at once (default 4) keeps playback smooth.
- Everything stays in step: the editor keeps the project, pop-outs edit it through it, and Undo/Redo work from any window. Windows close when the app locks, and protected media is never shown in a monitor unless it is safely available.

### Browser
- **An isolated Browser tab** with tabs, bookmarks and folders, homepage and startup page, history, and popup blocking (blocked popups are listed; allow one when you want it). It has its own storage, separate from the rest of the app, and pages can't reach the app.
- **Browser lock.** Lock the Browser with your app PIN or password; locking closes every page. "Protect the Browser tab" starts it locked. Downloads in progress pause while it is locked.
- **Remembered sign-ins** (on by default, with sites listed and a "Sign out of this site" button) and **optional saved passwords**: Save/Update prompts, one-click fill, and a management list. Saved passwords are sealed with Windows protection (and your app lock key when you have a lock).
- **Media on this page.** A sidebar lists the video, sound and pictures a page offers, with thumbnails, sizes and alternate qualities, filters, and "Scan again".

### Extract and Convert
- **Download** the media you pick from a page, or **Extract & Convert** it straight to MP4, GIF or sound. Direct files and ordinary HLS streams (including AES-128 encrypted ones) are supported. Jobs appear in the Jobs panel with progress, pause, resume, retry and cancel.
- **Destinations:** a folder, the Library, or both. Protected Library folders receive encrypted copies.
- **Enhanced Compatibility mode** (Browser settings): more patient timeouts and retries for awkward servers. Failures now say what happened, what to try, and whether Enhanced could help.
- **Safer downloads:** every request is checked against local and private addresses, and a loopback proxy pins each connection to the address that was checked (against DNS rebinding). Tokens in addresses are hidden in the Library, the job list and messages.

### Library integration
- Items from pages remember **where they came from** (page address with tokens removed; never the media address). Shown in tooltips and details, searchable, and editable from the Library context menu ("Add / Edit or remove download source..."). In protected folders the source is encrypted with the item; moving an item out to an unprotected folder drops it.

### Thumbnails, covers and a visual timeline
- **Custom thumbnails and covers:** a thumbnail dialog with frame picker and crop for Library items and projects; project and export covers; Library folder pictures; covers in the Open recent list (encrypted for password-protected projects). Capture a preview frame as a picture.
- **Visual timeline:** time-based filmstrips on clips (encrypted for protected media), a storyboard overview, jump box (scene number, time or name search), clip browser, hover playback, collapsible panel rows with a row-height step, and keyboard reordering (Alt+Left/Right; arrows, Alt+arrows, Home/End in the storyboard).

### Also
- Setup no longer reopens by itself after it was closed part-way, skipped or finished.
- Many security and robustness fixes found in review (see HANDOFF).

## Known limitations
- Everything listed for 1.3.2, 1.3.1, 1.3.0 and 1.2.0 still applies (unsigned builds, AMD and Intel encoders not hardware-tested, protection limits in `docs/SECURITY.md`).
- **Pop-outs:** the Timeline, Properties and its sections, Media/Music, Mixer, Jobs and the Browser pop out. The **Preview** and the Library tools (Library, Convert, Split/Trim) do not yet, and Quick mode has no pop-out buttons. Monitors show a panel's own content only: no "crop of the final composition", transitions, texts or overlays. There is no Lock button in pop-outs and monitor positions are not remembered.
- **Extraction:** DASH (`.mpd`) streams, separate HLS audio tracks (such a stream saves without that sound), DRM-protected media and live streams are not supported (DRM and live are refused, with an explanation). There is no From/To range selection or fast/precise cut when extracting. Extraction jobs are not kept across a restart.
- **Download address pinning cannot apply behind a system or PAC proxy**; there the name check and per-hop checks still do. A local program running as you can use the loopback download proxy for public addresses.
- **Media on this page** scans the top frame only (embedded players in iframes are seen only through network traffic), has no shadow DOM support, and needs "Scan again" on pages that change; `blob:` streams are listed as "cannot be fetched".
- **Browser:** popup-based sign-ins (OAuth pop-up windows) can't talk back to the page that opened them; use "Open externally". Two-step logins and sign-in forms in iframes are not captured for saving. **Saved-password Reveal and Copy need only a click when you have no app lock** (there is nothing to ask for). Saved-session cookies are stored in the data folder without the app's own encryption; the Browser lock controls access only.
- **Timeline:** a collapsed scene keeps its width on the time axis (its rows show one header); it is not squeezed narrower. Frame capture and scene collapse were not checked by eye in a visible window.
- **HDR export is not part of this release.** Exports are always SDR.
- **Not yet checked by eye:** moving the Browser between the editor and its pop-out, pop-outs at other display scalings, collapsed timeline rows while dragging, and the D2 comparison checklist. These happen in normal use of the installed build.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
