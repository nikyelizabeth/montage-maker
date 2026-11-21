# UIREVIEW-LAY-pip-b — report

Agent: claude-opus
Result: waiting
Date: 2026-11-20

## Journey status
No change (no product code touched).

## Why waiting
- `Depends: FIX-LAY-pip-review-b` is not done: it was moved to `planning/queue-hold/FIX-LAY-pip-review-b-waiting.md` after 10 `waiting` sessions (CODEX-LOG lines 62-71).
- The screen under review does not exist on develop yet: `src/renderer/**/PipTemplates*` has no match (Glob, HEAD f437235d4). LAY-pip code is only on lane-b (b5aea4847 / 2754284eb), not integrated.
- Evidence missing: the only matching shot is `planning/app/shots/lay-pip-1366x768.png`. There are no per-theme, Place-select or Ctrl K shots, and they can't be taken because the Inspector section isn't on develop.
- A truthful review of the fixed screen can't be written before the fix lands, so no verdict was given.

## Not done
- cp1-cp3 (read shots, PASS/FAIL tables, queue-hold polish file). Run once FIX-LAY-pip-review-b is done on develop.

## Notes
- Dirty entry tree (docs/FLAKY.md, docs/HEALTH.md, journeys results, planning/app shots/checks, etc.) was present on entry and was not committed.
- Manager: this review should also go to queue-hold until LAY-pip and its fix are integrated into develop.

## Session 2 (2026-11-20, claude-opus)
- Re-checked at HEAD 09303495d: `src/renderer/**/PipTemplatesFields.tsx` still has no match; `FIX-LAY-pip-review-b` is still in `planning/queue-hold/` (its report says `Result: waiting`).
- Result: waiting (second time). Under the 2026-11-10 12:18 rule the runner should now move this task to queue-hold; the manager re-queues it once LAY-pip and its fix are on develop.
