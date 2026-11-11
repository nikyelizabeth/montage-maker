# Task
Status: done
Model: opus
Id: UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image
Release: next private build
Requested: 2026-11-10 20:02
Lane: A
Size: small
Depends: UX-bookmarks-rename-lock-previews-custom-image
Owns: planning/reports/UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image.md, planning/reports (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only)

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently.
Screen: Browser bookmarks bar + add/rename dialog, All bookmarks menus, Home bookmark tiles; Preferences â†’ Browser lock-preview toggle; custom bookmark images.
Targets: no concept board (owner request feature). Review against task checkpoints and UX philosophy (rename discoverability, lock placeholders, Change imageâ€¦).
Evidence: planning/app/shots/ux-bookmarks-rename-bar-1366.png, ux-bookmarks-lock-placeholder-1366.png and planning/reports/UX-bookmarks-rename-lock-previews-custom-image.md. Re-shoot via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-bookmarks-rename-lock-previews.mjs` if needed.

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check CURRENT-RULES that apply (Private Browsing wording; Preferences Browser pref; Home tiles never on login/lock).
2. Write planning/reports/UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image.md: verdict PASS or FAIL; table element | expected | app | difference | severity. Usability table for rename entry points, lock placeholders, custom image.
3. If any high/medium: ONE fix task `planning/queue-b/3481a11c1-FIX-UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image.md` plus a new review after it. Then Status: done.
4. If PASS: Status: done.

Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Builder put lock-preview pref on UiPrefs Preferences â†’ Browser (not BrowserSecurity).
- Star adds then opens name dialog (harness-compatible).


## Moved from lane B (2026-11-10T20:04:58)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

