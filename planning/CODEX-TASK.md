## STATE (updated 2026-11-07 by claude)
Last commit: see git log (1.6.8 UX: Header centres project name + save state)
Done: CP2 (ux-click-count reachability run after old bars removed: jobs 4-12 all measured/reachable, none "not reachable"); CP1 (StatusStrip + system:stats IPC + shared/statusStrip.ts + test, mounted in App for every view; Header has Ctrl K search button; studio switch left with filled accent pill, project name + save state centred, Export primary on right; InspectorShell already shared in AdvancedView/MusicInspector)
Next action: CP3: screenshots of each studio vs concept PNGs into planning/reports/UX-unified-shell.md, then full npm test + build, then Status: done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-unified-shell
Release: 1.6.8
Lane: A
Size: large
Depends: none
Owns: src/renderer (shared shell components: top bar, status strip, inspector shell), studio windows that mount them
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

## Goal
SU-1..SU-3 from planning/roadmap/ADDENDUM-STUDIO-CONSISTENCY-2026-11-07.md (owner 18:13 PT "add it"). Every existing studio (Home, Video, Music, Combined, Documents, Browser, Player) uses ONE shared top bar (logo, studio picker pill in the studio accent, family switcher where related, project + save state centred, Search everything Ctrl K, studio actions with one primary action right), ONE shared status strip (save/autosave, studio line, CPU + disk, Ctrl K / ? hints) and the shared Inspector shell. Look: planning/designs/concept/*.png (data-unified-bar / data-status-strip in the .dc.html sources). Runs before the per-studio fidelity tasks 3444b-f so they build on this shell. Home/Video/Music/Combined keep the bar layout shown on their own boards (already this pattern) and gain the status strip. Registries from 3435f3 decide each studio's actions; no per-studio copies.

## Checkpoints
1. Shared TopBar + StatusStrip + InspectorShell components with tests (keyboard reachable, focus order, accessible names).
2. Mount in all existing studios; remove the old per-studio bars without losing any action (reachability test must pass).
3. Side-by-side screenshots of each studio vs its concept PNG in planning/reports/UX-unified-shell.md; typecheck, targeted tests, reachability, full npm test + build. Status: done.

Version (owner 18:17 PT): Music/Video/Combined targets are VERSION 2 (Main.png, VideoEditor.png, Combined.png). The *V3.png boards add only the shared top bar + status strip (3444a2); see designs/concept/README.md.
