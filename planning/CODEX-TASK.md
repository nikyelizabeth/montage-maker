## STATE (updated 2026-11-19T22:20:00Z by cursor)
Last commit: 15cd78fb2 QA-1.6.16: waiting on FIX-REVIEW-1.6.16-ml in queue-hold (cursor)
Done: none (gates not started)
Next action: wait for FIX-REVIEW-1.6.16-ml to leave queue-hold, land, and log Result: done; then re-run QA gates
Failing: none (not started)
Files in progress (uncommitted): none for this task (entry tree already dirty with unrelated shots/queue leftovers — not ours)

# Task
Status: ready
Model: sonnet
Agents: claude-opus,cursor
Id: QA-1.6.16
Release: 1.6.16
Lane: A
Size: medium
Depends: REVIEW-1.6.16, FIX-REVIEW-1.6.16-ml

# Goal
Release QA for 1.6.16, same as QA-1.6.15: typecheck, health:check (baseline changes only per reviewed row with a cause table), audit:release, bench:budgets, build, build:native, full npm test once, qa:ui pr then nightly (test windows on desktops 2-4; browser real-clicks may be ENVIRONMENT-BLOCKED by Bitdefender = allowed for drafts). Blocking findings: queue each fix in planning/queue/0200z2b-FIX-QA-1.6.16-<slug>.md and a rerun planning/queue/0200z2z-QA-1.6.16-rerun.md (Id QA-1.6.16-rerun, Depends the fix ids), and add them to PREP's Depends. Report planning/reports/QA-1.6.16.md with "Result: done (drafts)" only when blocking is 0.
