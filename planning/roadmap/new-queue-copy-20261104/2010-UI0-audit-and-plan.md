# Task

Status: queued
Model: sonnet
Id: UI0-audit-and-plan

## Goal
Audit the CURRENT UI before changing it and write the 1.6.2 plan. Take fresh screenshots (fresh instance with a test project of ~60 media items, a test Library with nested folders) of: Project Media (Montage), Library, Quick mode (each of the 5 steps), Properties docked AND detached (scrolled top to bottom: full length), the menu bar with each menu open, tooltips, empty Project Media/Library/Timeline/Jobs. If `planning/roadmap/owner-shots/` has images (owner screenshots), use them too and reference each one. List every concrete problem (clutter, repeated per-card filter dropdown, long Properties scroll, weak active-tab/selected states, unreadable text sizes, inconsistent spacing/sizes, toolbars not responsive). Enumerate EVERY current Properties/Inspector control (name, section, scope, store field) into `docs/spec/2026-11-04-ui-inventory.json`: it is the preservation list UI-7b must test against. Write `docs/spec/2026-11-04-ui-cleanup-plan.md` mapping each problem to UI-1..UI-13 with concrete layouts. No product code changes. Commit `UI 1.6.2: UI0 audit, inventory and plan`.

## Rules (every 1.6.2 task)
- Owner-approved roadmap: `planning/roadmap/RECONCILIATION-2026-11-04.md`, `planning/roadmap/feature-inventory.csv`, owner decisions `planning/roadmap/DECISIONS-2026-11-04.txt`, directive `planning/roadmap/DIRECTIVE-2026-11-04.txt` (section B). UI plan for this release: `docs/spec/2026-11-04-ui-cleanup-plan.md` (written by UI-0).
- Refine, do not rebuild: keep the 1.6.1 header, named menus, workspace tabs, contextual toolbar, Command Search and the 5-step Quick bar.
- NO function may be lost. Moving a control is fine; removing one is not. Add or extend a preservation test for every control you move. Old projects must load and behave the same.
- Reuse existing commands (`src/shared/commands.ts`), ops/undo, stores, theme tokens, import handlers and drop targets. No second implementation, no inert buttons.
- Security: nothing from locked/hidden/decoy areas may appear in new UI (names, thumbnails, tooltips, counts, recents).
- Check by eye: screenshots `planning/app/shots/162-<id>-*.png` with `planning/app/checks/lib/fresh.mjs` at 1280x720 and 1920x1080 (and DPR 1.5 where layout changes), docked and detached where relevant. Look at them.
- `npm run typecheck`, focused tests, then full `npm test` once. One commit `UI 1.6.2: <id> <short title>`. Never touch master, tags, the main checkout or publish anything.
- Write `planning/REPORT.md` (Result: done/partial/blocked). Blocked only for a real blocker.
