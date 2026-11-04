# Montage Maker 1.6.0

Release tag `v1.6.0`. A feature release on top of 1.5.0, built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.6.0.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.6.0 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" -> "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists. The checksum shows the file was not damaged; it does not show who published it.

## Upgrading
- In the app: **About and updates -> Check for updates -> Download -> Restart & Install Now**. 1.5.0 offers 1.6.0 this way (see Updates below).
- Same app id and folders as 1.5.0. Your projects, autosaves, Libraries, profiles, credentials, settings, browser data and layouts are kept.
- Projects stay in the same format. Background layers added in this release are stored in the project; open a copy if you want to open it in an older build.

## What's new

### AI search (local, optional)
- **Search by meaning:** find clips and photos by describing them ("a dog on a beach"). Your media is analysed on your PC; nothing is uploaded.
- **Models download on demand.** Nothing is bundled and nothing downloads until you ask. The search model is about 155 MB plus a small runtime of about 11 MB. The downloader shows progress, retries after network problems, can be cancelled, and checks every file against a fixed checksum.
- **Quality tags, near-duplicates and smart collections** built from the analysis, plus **folder and title suggestions** for your Library.
- The analysis data (vectors) is **encrypted** when you use app protection, and is not read while the Library is locked.

### AI assistant (local by default)
- **One assistant chat** (no modes) and **several chats**. Ask questions about your project, ask for suggestions, or ask it to make edits. Edits are shown as a **preview first and can be undone**.
- **Guided "make it about N minutes"** helps shorten or extend a montage.
- **Pre-export checks and export advice** point out likely problems before you export.
- **Local runtime manager:** the assistant runs a small language model on your PC. The model is about 2.5 GB, plus a runtime of about 14 MB (CPU) or 23 MB (Vulkan GPU). It is downloaded only when you choose to, from the AI settings.
- **Optional online assistant, off by default.** If you turn it on, Montage Maker **asks before every request** and shows what would be sent. Nothing is sent otherwise.
- Chats are stored in your profile and are encrypted when app encryption is on.

### Accounts
- **Add account** entry points where people look for them, and an admin setting to allow **self-signup**.
- **Guest account:** everything the guest did is wiped when they sign out.

### Preview and Timeline
- **Add panel** in the Preview and a **Draw panel**.
- **Right-click a panel** (Preview or Timeline) for filters, overlays, text, media, opacity, rename and delete.
- **Select a panel in the Preview** to resize or move it with handles; added panels show up everywhere.
- **Multiple background layers** with opacity and blend mode in the Timeline Backgrounds group.

### Storyboard
- **Mid-scene captures:** scene pictures can come from the middle of a scene, not only its first frame.

### Media
- **Still (non-animated) GIFs** now work like images, including in projects you already have.

### Browser
- **Right-click menu** for links and media (open, copy, download to Library, Extract & Convert).
- **Bookmarks bar** (show a bookmark on the bar, or keep it list-only) and right-click **Set as home page / Bookmark**.

### Updates
- Updates are checked **every 30 minutes** (interval configurable; automatic checks can be turned off; failures back off up to 6 hours). **Stable builds are only ever offered published stable releases** (never alpha, beta, preview, rc, draft or dev builds, and never older or equal versions).
- A small notice shows the version, date and a summary, with **View What's New, Download Update and Remind Me Later** (24 hours). Optional automatic download (off). Download progress with Cancel. **Preferences -> Updates** and a "Check for updates" menu item.
- **Save before updating:** installing with unsaved changes asks "Save your project before updating?" (Save Project & Update is the default; Save As and Cancel are there; "Update Without Saving..." needs a second confirmation). A preference "Automatically save before installation" is off by default.
- After a download choose **Restart & Install Now, Install When I Close Montage Maker, or Later**. The update never restarts while an export, conversion, enhancement or Library job runs, or while another profile has unsaved work or a running job. The restart installs silently (no installer wizard).
- **What's New** appears once after an update (can be turned off in Preferences -> Updates; it never unlocks protected content).
- **Your data is kept** by updates and uninstalling. If a future update has to change the format of saved data, the affected files are backed up first and restored, with a message showing the backup folder, if anything fails. The build is checked so no GitHub token can be packaged.
- The update path was tested on real installed builds (1.5.98 -> 1.5.99 with a local feed): unsaved work was saved first, the app restarted as the new version with project and settings intact, What's New appeared once, a pre-release of the same version was not offered, and Install When I Close never installed over unsaved work.
- Details: `docs/UPDATES-DATA-AND-SECURITY.md`; the plan for a signed public 1.0 is in `docs/spec/2026-11-03-public-1.0-transition.md` (plan only).

## Known limitations
- Everything listed for 1.5.0 and earlier still applies (unsigned builds, AMD and Intel encoders not hardware-tested, protection limits in `docs/SECURITY.md`), except the items this release addresses.
- **Search analysis runs on the CPU only** on this route. Large Libraries take a while to analyse (it runs in the background). GPU speed-ups and numbers are not available yet.
- **The local assistant is slow on a CPU-only PC**, and the small local model's Suggest and Edit answers are sometimes weak; check the preview before accepting an edit. Use the preview and Undo.
- **Not all new screens were checked by eye in the app.** Unit tests cover them, but these were not seen on screen: the Storyboard visible-first picture order and the still-GIF conversion on a real project, the Browser native right-click menu (checked by tests only), the dev-build Save As for a never-saved project in the update flow, and the multi-profile update path with two real processes.
- **Guest wipe on an SSD:** deleting the guest's files is not secure erasure (SSD wear levelling and file-system journals can keep traces). Do not use the Guest account for sensitive material.
- **Updater:** the checksum comes from the same release repository as the installer (integrity, not authenticity), so code signing remains a requirement before wider distribution. A real signed build and a real data-format migration have not been exercised (none exists yet).
- **Browser bookmarks bar** icons are letter chips, not favicons, and there is no "Inspect" item (page DevTools are disabled).
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
