# Montage Maker 1.2.0

Release tag `v1.2.0`. Built from `master` with `npm run dist:stable` (stable channel), which produces:
- `Montage Maker Setup 1.2.0.exe`: installer for the current user only (no administrator rights), with a choice of folder.
- `Montage Maker 1.2.0 win-x64.zip`: the same app unpacked; extract it anywhere and run `Montage Maker.exe`.

Both are unsigned, so Windows SmartScreen warns on first launch ("More info" → "Run anyway"). The app uses the default Electron icon.

## Upgrading from 1.1.0
- Same data folder (`%APPDATA%\Montage Maker Stable`), work folder and default output folder as 1.1.0; installing over 1.1.0 keeps your settings, projects, caches and jobs.
- Nothing is imported, moved, encrypted or reorganised on upgrade. The Library is optional and starts empty; protection is off until you set it up.
- On the first start after upgrading you get a short "What's new" note with an optional setup ("Open setup" / "Not now"). A new installation gets the setup itself; both can be skipped, and the setup is always in Settings → Setup….
- Projects from 1.1.0 and earlier open as before. A project only changes format if you protect it with a password.
- Development builds ("Montage Maker Dev") keep their own app id, data, work and output folders.

## What's new
- **Library** (new tab): keep media for reuse in any project. Folders, collections, favourites, recently used, finished exports; import by reference (the file stays where it is) or as a copy kept in the Library folder; titles and tags; search, sort, grid / list / details views; relink missing files; safe removal (references are only taken out of the list; copies go to "removed items" until emptied).
- **Background preparation**: details, thumbnails, sound outlines and (with "Prepare for editing") the preview copies the live preview plays, made while the computer is free and paused for playback and jobs. Items prepared in the Library are ready at once in any project.
- **Duplicates**: exact copies are found by content, can be skipped on import, and can be consolidated.
- **Protection (optional)**:
  - Protected Library folders that keep encrypted copies, with one shared password or a folder's own password, each with an optional recovery key; or the whole Library encrypted.
  - Password-protected projects (the project file, its autosaves, backups and export job records), each with its own recovery key.
  - Locking by hand, after idle time, on sleep and with the app lock; locked items and folder names are hidden.
  - Exports, conversions and splits can go straight into a Library folder, encrypted or not.
  - Library backup, restore and move, checked file by file, without decrypting anything.
  - What each protection covers, how recovery works and where unencrypted copies can exist are written down in `docs/SECURITY.md`.
- **First-run setup**: a short, skippable setup for folders, protection, performance, export defaults and the interface (scale, motion, tooltips).
- **Tutorial**: a Tutorial button (F1) with topics for every part of the app, short tours of each workspace that point at the real controls, and a demo project with generated sample media that opens as a separate, unsaved project.
- **Help everywhere**: every control explains itself on hover and on keyboard focus, including why a button is unavailable; tooltips can be delayed or turned off in Preferences, and the ⓘ buttons always work.

## Tested
- Developed and tested on one PC: Windows 11, Intel Core i9-10900K, NVIDIA GeForce RTX 4080, with the bundled FFmpeg 6.1.1.
- 280 automated tests; stage-by-stage checks for C1–C11 in `docs/HANDOFF.md`.
- An independent review of the protection code, with every finding either fixed or documented (`docs/HANDOFF.md`, C11), and a search of everything the app writes (data folder, caches, work and temporary folders, project and output folders) for the contents, names, passwords and recovery key of protected test media after using them everywhere: nothing found.
- The development package (same code, development identity) was tested from its unpacked folder with isolated data: first-start setup, Tutorial, demo project, export, Convert, Split / Trim, a protected folder, the app lock with app-file encryption, and projects from versions 2 and 3 of the format.
- A Library with 5,000 items stays responsive (search 5–14 ms, opening the tab 54 ms, smooth scrolling).
- The stable installer was built from `master` (SHA-256 `6A6AF1EFB276DE7DED8F69878EC3A9CBE361A43E241681C94A3ADCB9F2ABFAA2`). Its app id, uninstall id, data, work and output folders were checked against 1.1.0, and the built app read a copy of an existing 1.1.0 data folder's app lock correctly. It was installed over 1.1.0 on the development PC, where settings, projects, Library unlocking, saving and an export were confirmed.

## Known limitations
- Everything listed for 1.1.0 still applies (unsigned builds, untested AMD and Intel encoders, rough estimates in some cases, at most 2,000 equal parts, 16 panels of sound in the preview).
- Protection limits, in detail in `docs/SECURITY.md`:
  - The originals you import stay unencrypted where they were.
  - Temporary decrypted copies exist while protected items are being worked on.
  - Deleting is not secure erasure.
  - A 4-digit app PIN is weak against other programs running under your Windows account.
  - After encrypting an existing Library, the old unencrypted copies stay with the removed items until you empty them.
- Storing project documents in the Library is not part of this release; the Library holds media.
- No screen-reader, touch or other-DPI testing.
- Rolling back to 1.1.0 (its installer) keeps settings, the app lock and projects readable, but 1.1.0 can't open a Library, protected folders or password-protected projects made in 1.2.0.
- More detail, with measurements, in the "Unresolved issues" section of `docs/HANDOFF.md`.
