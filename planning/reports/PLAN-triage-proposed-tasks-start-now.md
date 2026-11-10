# Report — PLAN-triage-proposed-tasks-start-now

**Agent:** cursor  
**Lane:** C  
**Date:** 2026-11-10  
**Result:** done

## What / why

Produced `planning/replan/PLACEMENT-PLAN.md`: ranked list of proposed tasks that can **start now** under SPEED (deps + Owns), for manager placement. Lane C docs/planning only — no builds, tests, queue edits, or product code.

## Deliverable

| Artifact | Role |
|---|---|
| `planning/replan/PLACEMENT-PLAN.md` | Top 25 START NOW + next wave + excludes + apply notes |
| This report | Evidence + decisions |

## Method (evidence)

1. Read CURRENT-RULES + task Depends folders (`1.6.12/`, `1.6.13/`, DAW-GAP/M1/FC/FIL/HW, FOUNDATIONS-PLAN).  
2. Extracted all proposed files with `Start-NOW: yes` (26) plus top-level DAW-GAP/FIL/HW/M1.  
3. Compared Ids/scope to live `planning/queue` + `planning/queue-b` (+ queue-c noted).  
4. Built Owns overlap against **next 6 lane A** files by sort name (3464, 3465, 3465b, 3465e, 3495f4, 3496) and current lane B Owns hotspots.  
5. Demoted Index Start-NOW rows whose **file-level Depends are unmet** (AE-manifest, analysis-cache, UX4, EN3, EN6, PL1, ARCH-M*, QB unless softened).

## Key findings

- **Already queued:** FC1/4/5 + SL1/SL2 (lane B 3489*), FC3 + MV mix (3500b/c), FC2→3464.  
- **Immediate clear wins:** G3 licence matrix, loudness targets docs, PQ8+contract-audit, FIL-SAMPLER-1, HW-SCARLETT-1, DAW-GAP-MT1.  
- **Conflicts to schedule around:** R14 catalogue vs 3465b renderer; whats-new i18n vs 3481j; dual PQ8 → coalesce; 3490\* renderer week vs R14 debt UI.  
- **R13e debt cycle:** EN1↔flags↔main Depends need manager linearisation before placement.  
- **Owner exclusions:** HW-SCARLETT-7, SL3 installer-MB, purchases/public/signing.

## Commits

- `10be810e` — lane-c: PLAN-triage-proposed-tasks-start-now: PLACEMENT-PLAN top-25 START NOW (cursor)
- `b4f44efa` — lane-c: PLAN-triage-proposed-tasks-start-now: record commit sha in STATE/log/report (cursor)
- `e810e6d5` — lane-c: PLAN-triage-proposed-tasks-start-now: finalize STATE/log shas (cursor)

## Tests

none (planning) — Lane C docs-only; no npm/qa:ui/native/GPU.

## Follow-ups

None required in queue (Must-not-touch `planning/queue*`). Manager applies PLACEMENT-PLAN.

## Deviations

- AGENT-PROMPT text still describes lanes A/B only; followed user Lane C instructions + CURRENT-RULES § Lane C.  
- Entry worktree dirty with unrelated shared planning/src noise — **not** committed.

## Status

`Status: done`
