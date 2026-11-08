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
- **Limited PIN attempts** (product owner, 2026-11-01): after **N wrong PINs in a row** the PIN stops working and only the **password** (or recovery) unlocks; N is set by the user (default **5**, range 1–20). A successful password unlock resets the count and re-enables the PIN. The count survives restarts and sleep (stored in the vault record, not in memory; today's retry delays reset on restart — HANDOFF C11). After the limit is reached the PIN's key wrap is disabled (not merely hidden in the UI), so the PIN can't unlock through any route until the password re-enables it. Decoy PIN attempts count toward the same limit (no oracle telling real from decoy). The optional "erase after too many attempts" stays separate and off by default. UI: remaining attempts shown after a wrong PIN once 2 or fewer remain; the Security page explains that this stops guessing at the keyboard, while offline guessing of a copied vault is addressed by the password-after-8-hours rule and Argon2id.
- **Longer PINs** (product owner, 2026-11-01): PINs of **4–8 digits**; new setups default to **6**. Reject trivial PINs (all same digit, simple ascending/descending runs like 123456, the 20 most common PINs). Existing 4-digit PINs keep working; the Security page suggests upgrading. The PIN length is not shown on the lock screen (no length hint).
- **Failed-attempt alerts** (product owner, 2026-11-01): after a successful real unlock, show "N failed unlock attempts since you last unlocked (last: <date time>, PIN/password)" when N > 0, with a link to the security log. Never shown in a decoy view.
- **Security log** (product owner, 2026-11-01): Security page → "Activity" lists security events with time: unlocks (method), failed attempts (method; never the entered value), PIN disabled after too many attempts, lock/auto-lock/sleep lock, Security-page unlocks, credential and policy changes, recovery used, protected areas locked/unlocked, decoy access used (recorded, but visible only after a real unlock; the decoy view never shows the log or any sign of it). Stored encrypted with the app's key (unreadable while locked; failed attempts while locked are appended to a small sealed pending list and merged at the next real unlock). No passwords, PINs, file names or project names in entries. Kept for 90 days or 1,000 entries (user can clear it after authenticating; clearing is itself logged). Per data folder (per profile later).
- **Section locks** (product owner, 2026-11-01): the user can lock individual sections behind authentication: **the whole Library**, **the Jobs tab**, and **the Browser tab** (the Browser lock is spec §7). Locking a section hides its contents (names, thumbnails, paths, notifications) until unlocked with the PIN/password under the Security-page policies; running jobs keep running per the D11 rules. A section lock is an access gate in the app; for encryption at rest the Library's existing protection applies. Configured in Security → App access; logged in the Security log.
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

## Order change: updater and a stable release after D2 (2026-11-01)
- After D2 closes, **before D3**: build the in-app updater from spec §31 (About/Updates, check, release notes, electron-updater install from the public releases repo, stable/preview channels, never during a job or with unsaved work). D12 later only re-verifies it with the rest of Phase D.
- Then **release stable 1.3.0** (D1 + D2 + updater) with the existing release procedure: back up the stable data folder first (as for 1.2.0), merge `develop` into `master` in the main checkout, full tests, `npm run dist:stable`, install over 1.2.0, check settings/projects/Library kept, tag `v1.3.0`, branch `stable/1.3`, publish the installer to the public releases repo. 1.2.0 → 1.3.0 is a manual install (1.2.0 has no updater); later versions update in-app.
- Release steps that touch the main checkout or stable data run only with the product owner present and approving (not in the unattended queue).
- Then continue with D3.

## Release order after 1.3.0 (product owner, 2026-11-01)
1. **1.4:** HDR (product owner, 2026-11-01): input tone mapping for HDR phone clips, then opt-in HDR10/HLG export (tasks prepared in `planning/held/1.4/`); plus D3 (detachable workspaces, panel monitors, window lifecycle/security) + D9 (custom thumbnails, captures, visual timeline/storyboard).
2. **1.5:** operation layer (typed, validated, previewable, undoable edits) + local media indexing (auto-tagging, semantic search, smart collections, auto-sorting suggestions, display-name suggestions; design notes in `planning/designs/ai-assistant.md`) + the D10 security items requested so far that don't need the browser: limited PIN attempts, longer PINs, failed-attempt alerts, security log, section locks for the Library and Jobs. Starts with a short feasibility check for the local model runtime (packaging, GPU/CPU, installer size, model licence for commercial use).
3. **1.6:** AI assistant (local model runtime + model manager, Ask / Suggest / Edit, guided creation), optional cloud providers with consent.
4. **1.7: AI Enhance** (product owner, 2026-11-01): local video/photo/audio enhancement as non-destructive enhanced copies, in the clip inspector, Library, Convert, Mixer and the export dialog (enhance sources used + final output enhancement), included in the export time calculator; design notes `planning/designs/ai-enhance.md`. Reuses the AI runtime from 1.6; senior review first.
5. **1.8:** D4–D8 (isolated Browser, sessions and saved passwords, media detection, extraction, Library destinations), including the Browser section lock.
6. **1.9:** rest of D10 (Security page reorganisation, Argon2id, password after 8 h, decoy), D11, D12 (Phase D complete).
Each release: senior review for new architecture (D3, operation layer/indexing, AI runtime, AI Enhance, D4, D10), QA at the end, release with the product owner (backup, install, checks, publish).
User profiles follow after 1.9 unless reprioritised.

## Revised order: finish Phase D first (product owner, 2026-11-02)
Goal: finish Phase D (D1-D12) while using the usage allowance efficiently. Everything not in the D1-D12 spec moves to after Phase D. Order from now on:
1. **1.3.2** (automatic release): narrow-panel fixes + HDR *input* tone mapping (HDR plan tasks A1-A3). HDR *export* (plan tasks B0-B4, held in `planning/held/hdr-export/`) waits until after Phase D.
2. **1.4:** D3 (detachable workspaces, panel monitors, window lifecycle/security) + D9 (custom thumbnails/captures, visual timeline, storyboard).
3. **1.5:** D4-D8 (isolated Browser, sessions and saved passwords, media detection, extraction, Library destinations, Browser lock).
4. **1.6:** D10-D12 (Security page, Argon2id, password after 8 h, limited PIN attempts, longer PINs, failed-attempt alerts and security log, section locks, decoy; background work; About/updates re-check, packaged integration, full regression). **Phase D complete.**
5. After Phase D (not started): HDR export, operation layer + media indexing, AI assistant, AI Enhance, user profiles, Free/Pro licensing (design notes in `planning/designs/`, `docs/spec/2026-11-01-*-notes.md`).
Working method for throughput: Sonnet for every task and review agent; medium effort; minimal checks (CLAUDE.md "Checks: keep them minimal"); automatic releases; planner check-ins about hourly.
