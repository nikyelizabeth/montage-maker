# Task

Status: done
Model: sonnet
Id: UX-old-shell-pages
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: the shell of Video Quick mode and tool pages (Library, Convert, Split/Trim, Jobs, Browser page) â€” header components + CSS; NOT page content
Must-not-touch: native/, export, project format, page behaviour

## Why
Manager review 03:17 PT of planning/reports/fidelity/player-app-panels.png: the Library page (and the other tool pages reached from it) still shows the OLD shell â€” studio pills in the menu row plus a second row of "Montage / Library / Convert / Split-Trim / Jobs / Browser" pill buttons with undo/redo/Assistant. Advanced Video, Music and Combined use the shared studio bar (VideoEditorV3 / MainV3 / CombinedV5). Every screen except login must use the same shell (owner rule: File/Edit menu row stays everywhere; one studio bar).

## Checkpoints
1. Tool pages (Library, Convert, Split/Trim, Jobs, Browser) and Video Quick mode get the shared studio bar under the menu row: logo, studio picker / tabs, page title centred, page-relevant actions right. The old second row is removed; each of its destinations stays reachable from the studio picker / Tools menu / command palette (uiReachability must pass).
2. Undo/Redo and Assistant move into the studio bar right side (same place as in Advanced Video).
3. Shots of Library, Convert, Split/Trim, Jobs, Browser and Video Quick at 1440x900 into planning/reports/fidelity/shell-pages-*.png; typecheck, full npm test, build; git add -f planning files. No follow-up file.
