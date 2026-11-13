# Task

Status: proposed
Model: opus
Agents: claude-opus
Id: CE-monitors
Release: 1.6.17
Lane: A
Size: large
Major: yes
Depends: CE-audit-design
Owns: src/renderer/src/components (SourceMonitor.tsx new, PreviewPlayer.tsx, PreviewPanels.tsx), src/renderer/src/store, src/shared/montage (sourceMarks.ts new), test/, docs/help
Must-not-touch: native/, src/main/render.ts
Tests: npm run typecheck; test/sourceMarks.test.ts (new); targeted preview harness check; full npm test + build before last commit
Patent: none known (two-monitor layout is generic)
Common: COMMON.md

## Goal
Source monitor (plays a library clip with its own in/out marks, J/K/L, frame step, mark in/out, shows source timecode) next to the existing program monitor (the current preview). Dockable like other panels; a single-monitor layout stays the default so nothing is hidden.

## Checkpoints
1. Audit PreviewPlayer/PreviewPanels/player.ts: what plays a library item standalone today. Done when the plan names reuse points; no second player engine.
2. Source monitor panel: open a library item (double-click / Enter / Ctrl K), own transport, I/O marks stored per item in a session store (persisted as optional `marks` on the library item), mark in/out keys I / O, X clears, Alt+I/O clear one. Done when marks survive save/reopen and a test covers set/clear/clamp/old-project-open.
3. Program monitor shows timeline position with timecode + safe frame-step; focus rules (which monitor J/K/L controls) shown by a focus ring and status text. Done when keyboard-only operation works with screen reader labels.
4. Registered commands + shortcuts, help page "Source and program monitors", real screenshots in 3 themes + 150% scale, UIREVIEW queued.
