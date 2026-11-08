# Task

Status: queued
Model: sonnet
Id: UI2-header-menus-toolbar

## Goal
Refine (not rebuild) the 1.6.1 header: readable menu text and tooltips at 100/150/200% DPI, clear hover/active/disabled states, consistent icon sizes and click targets, logical separators, clearly marked active workspace tab (Montage vs Library especially) and Quick vs Advanced, contextual toolbar relevant to the active workspace with a working overflow menu at narrow widths, header height <= 56 px at 1280 (was 85). Menus, context menus, Command Search and hotkeys must run the same commands (test that walks COMMANDS).

## Rules (every 1.6.2 task)
- Owner-approved roadmap: `planning/roadmap/RECONCILIATION-2026-11-04.md`, `planning/roadmap/feature-inventory.csv`, owner decisions `planning/roadmap/DECISIONS-2026-11-04.txt`, directive `planning/roadmap/DIRECTIVE-2026-11-04.txt` (section B). UI plan for this release: `docs/spec/2026-11-04-ui-cleanup-plan.md` (written by UI-0).
- Refine, do not rebuild: keep the 1.6.1 header, named menus, workspace tabs, contextual toolbar, Command Search and the 5-step Quick bar.
- NO function may be lost. Moving a control is fine; removing one is not. Add or extend a preservation test for every control you move. Old projects must load and behave the same.
- Reuse existing commands (`src/shared/commands.ts`), ops/undo, stores, theme tokens, import handlers and drop targets. No second implementation, no inert buttons.
- Security: nothing from locked/hidden/decoy areas may appear in new UI (names, thumbnails, tooltips, counts, recents).
- Check by eye: screenshots `planning/app/shots/162-<id>-*.png` with `planning/app/checks/lib/fresh.mjs` at 1280x720 and 1920x1080 (and DPR 1.5 where layout changes), docked and detached where relevant. Look at them.
- `npm run typecheck`, focused tests, then full `npm test` once. One commit `UI 1.6.2: <id> <short title>`. Never touch master, tags, the main checkout or publish anything.
- Write `planning/REPORT.md` (Result: done/partial/blocked). Blocked only for a real blocker.
