# Montage Maker 1.5.0

Release tag `v1.5.0`. A feature release on top of 1.4.1, built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.5.0.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.5.0 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" -> "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists.

## Upgrading
- In the app: **About and updates -> Check for updates -> Download -> Restart to install**. 1.4.1 offers 1.5.0 this way.
- Same app id and folders as 1.4.1. On the first start 1.5.0 **migrates your existing data into the first profile** (see User profiles below). **A backup is taken first.** Going back to an older build after the migration is not supported.
- Projects stay in format version 4. Panels you delete or hide (opacity) are stored in the project; open a copy if you want to open it in an older build.

## What's new

### User profiles
- **Several people can use the app on one PC**, each with their own settings, projects, Library, keys, jobs and Browser data. A **picker** at start asks who is using it, and **Sign out** returns to it.
- **Automatic migration:** on the first start, everything you already have is moved into the **first profile, which is the admin profile**. A **backup is taken before anything is changed**. Your projects, Library, locks and settings are kept as they were.
- **Profile Manager** (admin): add, rename and remove profiles.
- **Visibility and privacy options:** profiles can be shown in the picker or hidden (a hidden profile is entered by typing its name and credential).
- **Updates and background work** are guarded across profiles, so one profile's update or job does not break another's.
- **Shared Library folders:** the building blocks (a shared area with its own keys) are in, but they are not yet reachable from the app (see Known limitations).

### Timeline
- **Rendering fixes:** pop-out timelines redraw correctly, scaling and row heights are right, and free vertical space is shared between rows.
- **Resizable tracks and label column**, shared between the docked and detached timeline.
- **Collapsible groups:** Panels, Music, Text, Backgrounds and Overlays each fold to a summary strip.
- **Panel names:** give panels names; they show in labels.
- **Add, remove, reorder and rename panels.** Hidden panels and opacity are supported.
- **Double-click jump** and better placement of pop-up editors.

### Transport
- **One shared transport** in the Preview and Timeline: play, pause, stop, frame step, and speeds from 0.25x to 4x.
- **Reverse playback** (muted), docked and detached.

### Storyboard
- **Outline view** of scenes: rename scenes, act on them in the outline, and duplicate inserted scenes.

### Media and Library
- **Sort and group** in the Media tab and in the Library.
- **Remove duplicates:** find duplicates in a project and merge their media.

### Fixes
- The Stage C and D fixes and rechecks, plus small fixes made before this release.

## Known limitations
- Everything listed for 1.4.1 and earlier still applies (unsigned builds, AMD and Intel encoders not hardware-tested, protection limits in `docs/SECURITY.md`), except the items this release addresses.
- **Profiles were checked in the app only in part.** Not yet run by eye: the picker, hidden-profile sign-in, the Profile Manager dialog, sign-out and its lingering work, and the message shown while an update is blocked.
- **Shared Library folders are core only:** there is no screen for them yet.
- **Profile privacy details (deferred):** the list of folders waiting for deletion holds a plain folder path (it can reveal that a hidden profile existed until it is swept); someone removed from a share is not re-keyed out of it; messages between profiles are not signed (same-account trust).
- **Sound at speeds:** the preview is muted at every speed except 1x (the plan allowed 0.5x to 2x to stay audible). Reverse is muted.
- **Docked Timeline height:** at its default height only the top rows are shown; panel rows scroll.
- **Updater:** the checksum comes from the same release repository as the installer (integrity, not authenticity), so code signing remains a requirement before wider distribution.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.
