# Task

Status: queued
Model: sonnet
Id: RM-roadmap-docs

## Goal
Safe handoff after 1.6.1 (docs only, no code). 1) Copy `planning/roadmap/RECONCILIATION-2026-11-04.md`, `feature-inventory.csv`, `DIRECTIVE-2026-11-04.txt`, `DECISIONS-2026-11-04.txt` into `docs/roadmap/` (permanent references). 2) Write `docs/ROADMAP.md`: the approved release order 1.6.2-1.6.19 + 1.7.x, the owner decisions (releases publish automatically after their QA gate: owner 2026-11-04 02:53, superseding the 02:50 approval rule; Connect optional in main installer with Explorer integration toggle, Chrome extension separate and unpacked first, Web Store later; ElevenLabs optional user-key only with cost notice; local AI folded into 1.6.6 only if low risk; signing/licensing planned now, nothing purchased; 1.6.31-1.6.39 retired and never published), how releases are split, and where each feature lives (pointer to the CSV). 3) Update the CSV: mark R161-ALL as released if `git tag --list v1.6.1` exists; LA-1..3 'New release' = '1.6.6 (if low risk) else 1.6.10'. 4) `docs/HANDOFF.md` and `docs/CHECKLIST.md`: add a 'Roadmap 2026-11-04' section (1.6.2 UI cleanup next; held old queue in planning/queue-hold kept until the 1.6.19 gate confirms coverage). Commit `Docs: approved roadmap 2026-11-04 and feature inventory`.

## Rules (every 1.6.2 task)
- Owner-approved roadmap: `planning/roadmap/RECONCILIATION-2026-11-04.md`, `planning/roadmap/feature-inventory.csv`, owner decisions `planning/roadmap/DECISIONS-2026-11-04.txt`, directive `planning/roadmap/DIRECTIVE-2026-11-04.txt` (section B). UI plan for this release: `docs/spec/2026-11-04-ui-cleanup-plan.md` (written by UI-0).
- Refine, do not rebuild: keep the 1.6.1 header, named menus, workspace tabs, contextual toolbar, Command Search and the 5-step Quick bar.
- NO function may be lost. Moving a control is fine; removing one is not. Add or extend a preservation test for every control you move. Old projects must load and behave the same.
- Reuse existing commands (`src/shared/commands.ts`), ops/undo, stores, theme tokens, import handlers and drop targets. No second implementation, no inert buttons.
- Security: nothing from locked/hidden/decoy areas may appear in new UI (names, thumbnails, tooltips, counts, recents).
- Check by eye: screenshots `planning/app/shots/162-<id>-*.png` with `planning/app/checks/lib/fresh.mjs` at 1280x720 and 1920x1080 (and DPR 1.5 where layout changes), docked and detached where relevant. Look at them.
- `npm run typecheck`, focused tests, then full `npm test` once. One commit `UI 1.6.2: <id> <short title>`. Never touch master, tags, the main checkout or publish anything.
- Write `planning/REPORT.md` (Result: done/partial/blocked). Blocked only for a real blocker.
