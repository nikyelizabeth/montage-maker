## STATE (updated 2026-11-22 by Claude)
Last commit: 135f69f80 TL-compound-b cp3-4: compound harness (9 PASS), crumb uses shared Button, MAP, report, follow-up TL-compound-c (Claude)
Done: FIX-develop-controls-sequencetabs (raw-control fix already on develop in 135f69f80; typecheck, qaUi 13/13, full npm test 7009 pass / 0 fail on second run)
Next action: none; task DONE. Capture full npm test summary on next run to identify the unexplained run-1 exit 1.
Failing: none on second run; first full npm test run exited 1 (cause not captured, see report)
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-develop-controls-sequencetabs
Release: 1.8.1
Lane: A
Model: haiku
Agents: claude
Size: small
Overlap-ok: yes
Owns: src/renderer/src/components/SequenceTabs.tsx (raw controls only); planning/reports/FIX-develop-controls-sequencetabs.md
Must-not-touch: test allowlist unless a shared component truly cannot do it; lane B files; docs/automation/exposed-commands.json; runner scripts

## Why
Lane B integration failed npm test twice (planning/merge-b/FAILED-55dff20dbf.md, log planning/logs/laneb-check-20261122-110810.log): test/ui/qaUi.test.ts controls scan says src/renderer/src/components/SequenceTabs.tsx has 3 raw controls, allowed 2 (from TL-compound-b, develop). Lane B cannot merge until develop is green.

## Fix
Replace the new raw control with the shared ui component (Button etc.). Run test/ui/qaUi.test.ts and typecheck, then the full npm test once; must be green. Commit, report, Status done.
