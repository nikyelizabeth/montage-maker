## STATE (updated 2026-11-20 by Claude)
Last commit: 65c3f8bf9 QA-1.6.18d cp1 (final commit follows)
Done: cp1-cp4 (qa:ui blocking 0; qa-engineer reviewed, light-scope fix applied)
Next action: none, task done.
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: QA-1.6.18d
Release: 1.6.18
Lane: A
Size: medium
Depends: QA-1.6.18c (checkpoints 1-2 done, see planning/reports/QA-1.6.18c.md)
Owns: src/renderer/src/components/colour/GradeCurvesEditor.tsx, src/renderer/src/components/colour/GradeWheelsEditor.tsx, src/renderer/src/components/VideoScopesPanel.tsx, scripts/ui-layers-allowlist.json, planning/reports/QA-1.6.18d.md, docs/FLAKY.md
Must-not-touch: stable checkout/data, runner files, other src
Tests: npm run typecheck; test/designTokens* (whichever covers lint:design-tokens); qa:ui PR matrix
Patent: none known
Common: COMMON.md

## Goal
Clear the only blocking qa:ui finding and finish QA-1.6.18c. `Result: done` only with no critical/high open.

## Checkpoints
1. Replace the raw colours in the three files (GradeCurvesEditor 7, GradeWheelsEditor 3, VideoScopesPanel 13) with design tokens (docs/design-system/); no look change in Mirage. Done when the design-tokens lint passes (quote output) and typecheck is clean.
2. AI settings + Search everything at 100/125/150/200% and all themes with a keyboard-only walk; Read the screenshots; rank findings.
3. Run `npm run qa:ui` PR matrix with run_in_background and wait via `node planning/app/wait-qa-ui.mjs <ISO start>`. Done when blocking = 0.
4. qa-engineer review (Sonnet). Done when `Result: done`.

## Manager decisions already made
- provider-settings.mjs is fixed (ccd515e51); protected-profile AI/search tests pass (82 tests, 81 pass, 1 optional skip).
- The 5 untested pages (login, live, capture, image, documents) are not present in this build and are not blockers.
