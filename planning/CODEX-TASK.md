## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) FIX-UX-notification-centre-review-shots re-promoted: already done (7ac2415e6); harness re-run 28/28 PASS
Done: 0, 1, 2, 3, 4 (no code change)
Next action: none — task done; manager may delete the re-promoted queue entry.
Failing: none
Files in progress (uncommitted): none of this task's (runner-owned dirty planning files left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-notification-centre-review-shots
Release: 1.6.11
Lane: A
Overlap-ok: yes
Size: small
Depends: FIX-UX-notification-centre-review
Owns: src/renderer/src/components/NotificationCentre.tsx, src/renderer/src/styles.css, src/shared/notifications.ts, test/notifications.test.ts, planning/app/checks/ux-notification-centre.mjs, planning/reports, docs/help/settings/notification-centre.md, docs/help/settings/images
Must-not-touch: native/, src/main/, any baseline

## Goal
Finish the harness half of FIX-UX-notification-centre-review (code fixes landed; shots blocked because node_modules/electron/dist/electron.exe was missing).

## Checkpoints
0. Confirm `node_modules/electron/dist/electron.exe` exists. If not: `npm rebuild electron` (or `npm install`); if still missing, Result: blocked naming the refused commands. Done when the file exists.
1. `npm run build`, then run `planning/hw.ps1 check planning/app/checks/ux-notification-centre.mjs` (desktop window mode). Done when every PASS line prints for 1440 and 1366 (panel below top bar, bell + Help clickable, bell toggles closed, no "Change folder"/"Details", Mark all read enabled with DND on, Help left of Notifications).
2. Read planning/designs/concept/NotifyHelpV1.png and the shots `planning/app/shots/ux-notification-centre-{all,dnd,help}-mirage-{1440,1366}.png`; write the difference table (element | board | app | fixed/MISSING-with-reason) in planning/reports/FIX-UX-notification-centre-review-shots.md. Fix in-scope medium differences, re-shoot.
3. Copy one Help+Notifications shot into docs/help/settings/images via `npm run help:shot -- <src> <dst>` and reference it in docs/help/settings/notification-centre.md. Done when the help page shows a real screenshot.
4. If code changed: `npm run typecheck`, notifications test, full `npm test` (CSS) before the last commit.

## Manager decisions (made by FIX-UX-notification-centre-review)
- Panel top = measured `.header` bottom + 2 px (CSS var `--notification-top`, fallback 48 px); Help/Tutorial/Assistant panels use the same top while notifications are open.
- "Change folder" and "Details" relabelled "Open Jobs" (action id `open-jobs`); legacy ids still open Jobs for stored cards. Failed exports always offer Open Jobs.
- Mark all read is enabled iff something is unread (`canMarkAllRead`), never tied to DND. The old DND shot looked disabled because the script clicked Mark all read first.
- Low-severity styling (panel width ~440, pill tabs, blue update accent) not in this fix; goes to queue-hold polish if the 1b review still lists it.
