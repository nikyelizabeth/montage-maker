# CE-debt — 1.6.17 maintainability triage

Agent: claude
Result: done (triage only; no code changed)
Lane: A (develop)

## What and why
Depends (CE-help-demo-i18n, partial c0078d68f + CE-help-i18n-extract 21dc7ed76) is met per the manager decision of 2026-11-19 21:37, so the waiting state from earlier sessions is cleared.

Checkpoint 1: pick ONE item from docs/DEBT.md touching the edit/timeline modules, or retire a flag whose criteria in docs/FLAGS.md are met.

Findings:
- No DEBT.md row is scoped to the edit/timeline modules. TimelineView/Arrangement have no row. D-006 is music/UI carry work.
- Closest candidate: D-003 `PanelMenu.tsx` ↔ `PreviewPanels.tsx` (`openSection` move). Needs `src/renderer` Owns and gesture/undo preservation tests; this task's Owns is docs/DEBT.md + docs/FLAGS.md only. Not taken.
- D-007 `App.tsx::App` complexity: renderer composition, out of scope. Not taken.
- FLAGS.md: TRANSPORT_FOLLOW and COMBINED_EXPORT_MIX retirement criteria are unmet (2026-11-19 audit in that file). MM_KEY_VAULT, JUCE_ASIO and others are intentional. No flag retired; no new flag recorded.

Decision (Claude): the register has nothing relevant to the edit/timeline modules that this task may safely change, so per the task text ("write why and finish") the change is documentation only.

## Checkpoint status
- Checkpoint 1 (pick item, name files and acceptance): done as a triage. Recorded in docs/DEBT.md section "CE-debt triage (1.6.17, 2026-11-19)".
- Checkpoint 2 (do the item): n/a, no item chosen.

## Files changed
- docs/DEBT.md (triage section appended)
- planning/reports/CE-debt.md (this report)
- planning/CODEX-TASK.md (STATE, Status: done)
- planning/CODEX-REPORT.md, planning/CODEX-LOG.md (one line)

## Tests
- `npm run typecheck`: passed, no errors (`tsc --noEmit` printed nothing).
- Full `npm test` and `npm run build`: not run. Docs-only diff; no code, test or contract changed, so the stage-end rule does not apply. The task's Tests line still lists them for a code change.

## Commits
- Single commit on develop (see CODEX-LOG line for sha).

## Follow-ups
- Re-open D-003 `PanelMenu` ↔ `PreviewPanels` when a UI task owns `src/renderer` and can add preservation tests (right-click groups, Advanced-only refusals, undo names).
- Manager: move this task out of queue-hold / mark closed as the triage completed. Agent did not promote or delete queue files.
