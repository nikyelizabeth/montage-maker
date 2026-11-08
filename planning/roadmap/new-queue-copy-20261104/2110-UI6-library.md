# Task

Status: queued
Model: sonnet
Id: UI6-library

## Goal
Library clarity: persistent profile Library vs Project Media unmistakable (labels, header, colours from tokens); copied/encrypted vs external referenced shown on items and in details; folder tree with breadcrumbs, protected folders, collections, smart collections, favourites, recents, sort/group/search/tags; batch move/tag/delete with confirmation and undo where existing; duplicate management; item details; informative empty states. Shared card components with UI3 where needs match. Coherent double-click/drag/right-click. Security test: hidden/locked folder names, thumbnails, counts and search hits never appear.

## Rules (every 1.6.2 task)
- Owner-approved roadmap: `planning/roadmap/RECONCILIATION-2026-11-04.md`, `planning/roadmap/feature-inventory.csv`, owner decisions `planning/roadmap/DECISIONS-2026-11-04.txt`, directive `planning/roadmap/DIRECTIVE-2026-11-04.txt` (section B). UI plan for this release: `docs/spec/2026-11-04-ui-cleanup-plan.md` (written by UI-0).
- Refine, do not rebuild: keep the 1.6.1 header, named menus, workspace tabs, contextual toolbar, Command Search and the 5-step Quick bar.
- NO function may be lost. Moving a control is fine; removing one is not. Add or extend a preservation test for every control you move. Old projects must load and behave the same.
- Reuse existing commands (`src/shared/commands.ts`), ops/undo, stores, theme tokens, import handlers and drop targets. No second implementation, no inert buttons.
- Security: nothing from locked/hidden/decoy areas may appear in new UI (names, thumbnails, tooltips, counts, recents).
- Check by eye: screenshots `planning/app/shots/162-<id>-*.png` with `planning/app/checks/lib/fresh.mjs` at 1280x720 and 1920x1080 (and DPR 1.5 where layout changes), docked and detached where relevant. Look at them.
- `npm run typecheck`, focused tests, then full `npm test` once. One commit `UI 1.6.2: <id> <short title>`. Never touch master, tags, the main checkout or publish anything.
- Write `planning/REPORT.md` (Result: done/partial/blocked). Blocked only for a real blocker.
