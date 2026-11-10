# v2 / 10 — Ranked SPEED workflow improvements

Authority: `OWNER-DECISIONS-2026-11-09-SPEED.md` (approved 23:37). Keep short — **no new planning stages**.

## Ranked list (largest immediate improvement first)

| Rank | Change | Why it wins | Risk / staging |
|---|---|---|---|
| 1 | **Lane B integration fix** (planning-junction sync conflicts, false failed checks) | Evidence: ~2 merges / 3.2 days vs 150 conflicts; Cursor work stranded | Stage 1 proposal → validate 24h → Stage 2 permanent |
| 2 | **Shared dependency-aware backlog** for Claude + Cursor (+ Lane C docs) | Cuts idle/waiting; SPEED primary metric | Owns must stay disjoint; runner busy flags |
| 3 | **Private dev-build channel** coalesced + on-demand (~45 min target) | Owner tries features without waiting for milestone QA | Data-safety rules in `02` / `06` |
| 4 | **Hosted CI** for unit/typecheck/qa:ui shards | Frees PC for RT/GPU; fewer in-session test partials (37% partials, many harness/qa:ui) | Needs O-6 credentials; path filters |
| 5 | **Version-independent scheduling** (already approved) | Removes artificial freezes | Depends+Owns still enforced |
| 6 | **Machine-exclusive soaks/qa:ui** outside agent sessions | Stops 3–9 h session burns on QUIET work | Runner schedules + QUIET hygiene |
| 7 | **Task lint + RULES-CORE split** | Fewer partials from missing acceptance/tests; less context tax | Mapping table so no rule is lost |
| 8 | **Short-lived agent branches + PRs** | Replaces long-lived squash conflict generator | After CI on (Stage 3) |

## Quality floor (never trade away)

RT audio safety; project integrity; encryption; compatibility; essential regression tests (including Music → synced video export once gaps land).

## Metrics dashboard (minimal)

Track: request→installable; integrated features; agent wait; merge conflicts; test duration; rework. Ignore LOC/commits/agent count.
