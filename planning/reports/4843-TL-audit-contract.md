# 4843-TL-audit-contract report

Agent: Claude
Result: done (docs and traceability only; code gaps routed to queue tasks, see Deviations)
Release: 1.8.1 · Lane A · branch develop · Depends 4842-PQ8-refresh (done, 7d9f00f5f)

## Journey status (first)
- J4 filmmaker multicam/timeline: still **partial** (docs/journeys/J4-filmmaker.md row 3). This task changes no code, so no stage changed.
- J1/J2/J3/J6/J7: untouched (docs only).

## What and why
Checkpoint 1 (audit): compared 1.8.0 code, tests and claims against E2–E7, TL-MT, ARCH-1, CC-8. Found that the 1.8.0 "COVERED" claims for E2, E4 (video rows), E5 and CC-8 have no backing symbols in the video timeline. E6 (presets, editor, JSON) and E7 (history panel) exist. ARCH-1 timebase exists but video clips still use float seconds. TL-MT has no sequence id anywhere in `src/`.

Checkpoint 2 (spec and matrix): because Owns is docs-only and the goal is "Specify", I wrote the sequence contract and the requirement matrix. No code, no store, no engine added.

Checkpoint 3 (verify): see Tests below.

## Commits
- Single commit on develop (sha in the log line; the commit adds the three docs files below plus this report).

Files:
- `docs/spec/2026-11-14-timeline-sequence-contract.md` (new): stable ids, active/export sequence, scene/panel coexistence, acyclic nesting (depth 8, proposed), timing boundaries, independent video/music timelines with one transport, undo/atomicity, persistence gate (G-DATA/G-MIGRATE), protected/hidden rules, 12 acceptance tests.
- `docs/roadmap/TL-TRACEABILITY-1.8.1.md` (new): requirement matrix (E2, E4, E5, E6, E7, TL-MT, TL-MT multicam, ARCH-1, CC-8) with symbols, tests, status and routed task; regression-only list; bounded path list.
- `planning/reports/4843-TL-audit-contract.md` (this file, committed with `git add -f`).

## Audit result (status key in the matrix)
- E2 J/L cuts: **not found**. Routed 4851.
- E4 lock/mute/solo: **partial**; only music `muteTrack`/`soloTrack`. Routed 4852.
- E5 compound clips: **not found** (scenes are flat). Routed 4846, 4848–4850.
- E6 shortcuts: **partial**; editor, presets and JSON found; J/K/L shuttle not found by search. Routed 4853 (to confirm).
- E7 history panel: **found** (`historyPanel.test.ts`); in-app check only.
- TL-MT: **not found**. Routed 4844–4850.
- ARCH-1: **partial**; timebase and anchor tests exist; video clips not on integer frames. Routed 4844.
- CC-8: **not found** (playhead extraction/crop). Not assigned in the queue.

## Tests (actual output)
- `npm run typecheck`: `tsc --noEmit` ran with no errors reported (no output lines).
- `npm run docs:map:check`: `docs/MAP.md is current.`
- Full `npm test` (first run, same tree): `ℹ tests 4859`, `ℹ suites 4`, `ℹ pass 4852`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 7`, `ℹ todo 0`, `ℹ duration_ms 256075`.
- `npm run build` (electron-vite): main, preload and renderer all built (`✓ built in 998ms`, `38ms`, `1.73s`). Pre-existing `INEFFECTIVE_DYNAMIC_IMPORT` warnings are unchanged by this task (docs only).
- In-app harness checks: not applicable (no UI or code change). Screenshots: none.
- Note: I accidentally started a second full `npm test` run (via `npm test -- --help`); I stopped it with TaskStop. Its output is not used.

## Deviations
1. Checkpoint 2 said "implement the compatible missing slice". The Owns are docs-only and the goal is "No new engine or store", so the slice delivered is the contract and matrix. Code work starts at 4844 (frame model), which depends on this contract.
2. The 1.8.0 "COVERED" rows in `docs/roadmap/feature-inventory.csv` and `planning/reports/RECONCILIATION-2026-11-06.md` are contradicted by the audit for E2, E4 (video), E5 and CC-8. I did not edit those files (outside Owns).

## Decisions I made (for review)
- Implicit single sequence for projects without a `sequences` field; written back only after the user creates a second sequence (contract §2, §9).
- Maximum nesting depth 8 (contract §5).
- Export always reads one explicit `exportSequenceId` (contract §3).

## Follow-ups / needs manager or owner
- Manager: confirm which queue task owns CC-8 (candidate 4845); correct the E2/E4/E5/CC-8 statuses in feature-inventory and RECONCILIATION.
- Manager: confirm 4853 includes J/K/L shuttle.
- Owner (gate): any conversion of stored project files needs G-DATA and G-MIGRATE approval (contract §9). Not requested here; nothing converted.

## Working tree notes
- Before the task, `git status` showed many modified `planning/` files and an untracked `test/j2kProbe.scratch.test.ts` that are not mine. They were not committed.

Agent: Claude
