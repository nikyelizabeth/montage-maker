## STATE (updated 2026-11-20T12:35:00Z by cursor)
Last commit: 859a73512 1.6.17: FIX-QA-1.6.17-ui-gate cp1
Done: cp1
Next action: commit 12 video baselines with cause table; build; run qa:ui pr; full npm test; finish report
Failing: none (design:check OK; typecheck OK; visual pending qa:ui)
Files in progress (uncommitted): test/ui/baselines/video-{mirage,light,hc}-*.png (12 rows); planning/reports/FIX-QA-1.6.17-ui-gate.md; planning/CODEX-TASK.md
Entry dirty (left alone): docs/HEALTH.md; planning/ALERT-*; planning/app/**; planning/queue/**; other planning/reports/** (pre-existing; not ours)

# Task
Status: ready
Model: sonnet
Agents: claude-opus,claude,cursor
Id: FIX-QA-1.6.17-ui-gate
Release: 1.6.17
Lane: A
Size: medium
Depends: QA-1.6.17
Owns: src/renderer/src/components/CreditsEditor.tsx; src/renderer/src/components/TimelineView.tsx; waveform zoom button markup; scripts/design-check-allowlist.json; test/ui/baselines (only reviewed rows); planning/reports/FIX-QA-1.6.17-ui-gate.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md
Must-not-touch: native/; encryption; runner/release scripts; blind baseline refreshes
Tests: npm run qa:ui (pr) blocking 0; full npm test once before the last commit (CSS/tokens rule)

# Goal
Clear QA-1.6.17 qa:ui blocking (see planning/reports/qa-ui-1.6.16.md): design-tokens raw colour in CreditsEditor.tsx and TimelineView.tsx (1 each, allowed 0); axe label-content-name-mismatch on `button[aria-label="Waveform zoom out"]` (visible label vs visible text); video-* visual diffs 5-10% in mirage/light/hc at 1366x768 and 1920x1080, 100/150% (Read diff images; refresh a baseline only for a deliberate signed change with a cause table, otherwise fix the UI); gallery mirage/hc 0.20% (medium, borderline).

## Checkpoints
1. design-tokens + axe fixes. Done when those rows pass.
2. video visual diffs explained per row (cause table) and fixed/refreshed per rules; run `node planning/app/restore-baselines.mjs`. Done when qa:ui pr blocking is 0.
