# Task

Status: done
Model: opus
Id: UIREVIEW-UX-music-commands-studio-scope
Release: 1.6.9
Lane: A
Size: small
Depends: UX-music-commands-studio-scope
Owns: planning/reports/UIREVIEW-UX-music-commands-studio-scope.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently.
Screen / behaviour: command availability by studio (audit F8) â€” Video Ctrl K must not list music edits / Mix as WAV; Music and Music Video must; Music View loses Montage; Music Media shows Add audioâ€¦ + Import MIDIâ€¦ instead of Import files/folder/from Library.
Targets: audit intent in planning/reports/ux/UX-AUDIT-2026-11.md F8 (Flexible; no board pixel match required beyond menu/Ctrl K honesty).
Evidence: planning/app/shots/ux-music-commands-studio-scope/* and planning/reports/UX-music-commands-studio-scope.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-commands-studio-scope.mjs`.

UX check (owner philosophy): duplicate/wrong-studio commands; dead controls; registry honesty; discoverability of Mix as WAV and Add audio in the studios that own them; Music Media not offering video imports.

## Checkpoints
1. Read EVERY evidence PNG yourself (video/music/combined command-search, music-view-menu, music-media-menu, theme media shots). Also check standing owner rules (menu row; Music Video naming; honest UI).
2. Write planning/reports/UIREVIEW-UX-music-commands-studio-scope.md: verdict PASS or FAIL, table element | intent | app | difference | severity. List MISSING with reason.
3. If any high or medium difference: write ONE fix task `planning/queue/3490e1a-FIX-UX-music-commands-studio-scope-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns from parent builder where safe, Depends: UIREVIEW-UX-music-commands-studio-scope) and require a new review `3490e1b-UIREVIEW-...` after it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from builder)
- `music-studio` remains flag-only for navigation; editing uses `studio:music+combined`.
- Mix as WAV scoped to Music + Music Video only.
- Media.fromLibrary added to Media menu so Music can hide the video-import group.


## Moved from lane B (2026-11-10T12:49:20)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

