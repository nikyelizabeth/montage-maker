# Task

Status: proposed
Model: sonnet
Id: CE-sync-lock
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-audit-design
Owns: src/shared/montage (laneLock.ts new, ripple.ts, edit.ts), src/renderer/src/components/TimelineView.tsx, test/, docs/help
Must-not-touch: native/
Tests: npm run typecheck; test/laneLock.test.ts (new); test/ripple.test.ts; full npm test + build before last commit
Patent: magnetic = ripple + sync lock + link groups only (PATENT-CHECKLIST)
Common: COMMON.md

## Goal
Owner 2026-11-12 20:12: lane (panel) lock and sync lock. A locked lane refuses edits; with sync lock ON a ripple/insert/delete shifts every sync-locked lane by the same amount so lanes stay in sync (gap fillers inserted where a lane has no clip). Includes the music track as a lane.

## Checkpoints
1. Audit: confirm there is no lane lock today (record grep), how rippleRemove treats other panels and linked panels. Done when the behaviour table is written.
2. Optional per-panel `locked` and `syncLock` (per scene, default off for old projects, unknown fields preserved). Ops `lane.lock`, `lane.syncLock`; rippleRemove/insert/3-point ops honour them; locked-lane refusal message names the lane. Done when tests cover ripple with/without sync lock, locked lane refusal, undo, old-project open.
3. UI: lock + sync icons on lane headers (shared Controls), Ctrl K commands, help page. Done when keyboard + screen-reader labels work and screenshots in 3 themes are inspected.
