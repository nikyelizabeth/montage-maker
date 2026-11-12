# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UX-notification-centre-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-notification-centre
Owns: src/renderer/src/components/NotificationCentre.tsx, src/renderer/src/components/HomeTopBar.tsx, src/renderer/src/components/Header.tsx, src/renderer/src/styles.css, src/renderer/src/App.tsx, test/notifications.test.ts, planning/app/checks/ux-notification-centre.mjs, planning/reports
Must-not-touch: native/, src/main/, any baseline

## Goal
Fix the differences in planning/reports/UIREVIEW-UX-notification-centre.md against planning/designs/concept/NotifyHelpV1.png.

## Checkpoints
1. Panel starts below the top bar (like the board), so the bell, badge and Help button stay visible and clickable. Done when a re-shot at 1440x900 shows the full top bar and the bell toggles the panel.
2. "Change folder" (failed export) and "Details" (plug-in) either do what they say or are relabelled "Open Jobs". Add a small test. Done when test/notifications.test.ts passes.
3. Shoot Help and Notifications open together at 1440x900 and 1366x768; Read both images and compare to the board. Mark all read must not depend on DND.
4. Run `npm run typecheck`, the notifications test, and the full `npm test` (CSS change) before the last commit. Read board and app shots, list differences, fix, re-shoot.

## Manager decisions
A new review `UX-notification-centre1b-UIREVIEW-UX-notification-centre1a.md` follows. Cap: further differences go to queue-hold.
