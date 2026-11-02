# Phase D product decisions (product owner, 2026-11-01)

Decisions the spec left open. They apply to the named stages; the spec stays authoritative for everything else.

## D5 Browser sessions and passwords
- Defaults for a new user: remember website sign-ins (cookies/site storage) and keep browsing history; each clearable separately (spec §5).
- **Saved passwords: yes**, through Windows-protected storage (Electron `safeStorage`/DPAPI) and, when the app lock is set, also bound to the app's vault key, so they're unusable while locked and useless on another PC or Windows account. Behaviour:
  - Ask before saving ("Save password for <site>? Save · Never for this site · Not now").
  - Fill only after the user clicks the suggestion, only on the exact origin, never in subframes or other sites.
  - Management screen lists sites + usernames; reveal/copy needs PIN/password; edit, delete, delete all; separate from clearing cookies/history.
  - Never in settings, logs, projects, backups or the extractor/editor. Per data folder (per profile later).
  - Known limit (documented, as for Chrome): malware running as the same Windows user while the app is unlocked.
- `senior-engineer` reviews the credential storage and the fill mechanism (how the browser fills fields without giving web pages any app API) before implementation.

## D7 Extraction
- Sources: **direct media only**: files and standard HLS/DASH streams the page itself exposes. No site-specific downloader (yt-dlp etc.) for now; revisit before commercial release. Never bypass DRM, paywalls or "no download" protections; DRM media is refused with an explanation.
- A short notice on first use: only download media you have the right to save (rereadable in Help).

## D10 Security
- "Require password after the app has been locked for X": **default 8 hours** (user can change: always, other times, off).
- Decoy access default view: **blank project** (no recent files, no Library contents). "Chosen safe content" stays available as the spec's alternative.

## D11 Background work
- New setting **"Keep protected jobs running while locked"**: **off by default**. When on, exports/conversions/downloads that need encryption keys continue after locking through an explicit, scoped background authorization (only that job's keys, held in the main process until the job ends, then zeroed); the UI says so plainly.
- With the setting off:
  - **Auto-lock** (idle/sleep): protected jobs pause safely, as today; unprotected jobs continue.
  - **Manual lock** with protected jobs running: **ask** ("Pause them / Keep them running this time / Cancel lock").
- Export completion choice: default **Keep project open**; "Save and close after export" and "Ask me when it finishes" one click away in the export dialog and Jobs (spec §29), changeable while running.

## D12 Updates and releases
- Update source: a **separate public GitHub repo holding only releases** (installers + notes); the code stays in a private repo. No access token in the app.
- Install: **in-app updater** (electron-updater): verify, ask before restart, never during a job or with unsaved work. Stable and preview channels separate.
- Code signing: **before commercial release**, not in Phase D. Until then the About screen and docs state that builds are unsigned.

## Backup
- A **private GitHub repo** as `origin`. `develop` pushed at each stage end (a queued step), tags at releases. Never push secrets, private media or customer data.
