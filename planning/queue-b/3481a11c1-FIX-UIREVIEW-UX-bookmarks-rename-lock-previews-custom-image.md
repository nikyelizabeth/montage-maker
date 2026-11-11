# Task
Status: queued
Model: sonnet
Id: FIX-UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image
Release: next private build
Lane: B
Size: small
Depends: UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image
Owns: planning/app/checks/ux-bookmarks-rename-lock-previews.mjs, planning/app/shots, planning/reports/FIX-UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image.md
Must-not-touch: native/, test/, planning/reports/fidelity/SIGNOFF.md

# Goal
The UI review (planning/reports/UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image.md) found the existing shots prove only the bar chip and the PIN card. Extend the harness and capture real evidence; fix any product bug it exposes (smallest change, within the bookmarks files from the original task).

## Checkpoints
1. Shoot the add/rename dialog (prefilled title) and the right-click menu with Rename… and Change image…. Done when both PNGs exist in planning/app/shots and are Read.
2. Shoot the All bookmarks menu and Home tiles (renamed title, custom image). Done when PNGs exist.
3. Shoot the locked state with the pref OFF showing neutral placeholders (bar and Home, names visible). The Browser unlock card is not the right surface: lock the profile or section so placeholders render. Done when a shot shows a placeholder.
4. Shoot Preferences → Browser with the toggle (default off). Done when the PNG exists.
5. Write the report with a table of shot | what it proves; Result done; commit.

## Manager decisions
- Evidence-only unless a shot exposes a defect; the pref stays on UiPrefs, default OFF.
