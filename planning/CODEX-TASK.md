## STATE (updated 2026-11-20T12:45:00Z by cursor)
Last commit: 113867b4e 1.6.17: FIX-QA-1.6.17-ui-gate cp2 baselines (finalizing)
Done: cp1, cp2
Next action: none (task done)
Failing: none (qa:ui pr blocking 0; npm test 6234 pass / 0 fail)
Files in progress (uncommitted): planning/reports/FIX-QA-1.6.17-ui-gate.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md; planning/CODEX-REPORT.md
Entry dirty (left alone): docs/HEALTH.md; planning/ALERT-*; planning/app/**; planning/queue/**; other planning/reports/** (pre-existing; not ours)

# Task
Status: done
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
Output: 859a73512, 113867b4e, (this commit)

# Goal
Clear QA-1.6.17 qa:ui blocking (see planning/reports/qa-ui-1.6.16.md): design-tokens raw colour in CreditsEditor.tsx and TimelineView.tsx (1 each, allowed 0); axe label-content-name-mismatch on `button[aria-label="Waveform zoom out"]` (visible label vs visible text); video-* visual diffs 5-10% in mirage/light/hc at 1366x768 and 1920x1080, 100/150% (Read diff images; refresh a baseline only for a deliberate signed change with a cause table, otherwise fix the UI); gallery mirage/hc 0.20% (medium, borderline).

## Checkpoints
1. design-tokens + axe fixes. Done when those rows pass.
2. video visual diffs explained per row (cause table) and fixed/refreshed per rules; run `node planning/app/restore-baselines.mjs`. Done when qa:ui pr blocking is 0.
