## STATE (updated 2026-11-17T13:12:00Z by cursor)
Last commit: (pending) checkpoint 1 design-token lint
Done: checkpoint 1 — raw fontSize/colour replaced in 7 files; design:check OK; typecheck clean; lyrics+samplePencil 16/16
Next action: checkpoint 2 — explain/fix settings/profile/browser visual diffs; refresh baselines only for deliberate reviewed changes
Failing: settings/profile/browser visual diffs; health:check cycles/complexity
Files in progress (uncommitted): LyricsHost.tsx, lyricsPanel.tsx, MenuBarBindings.tsx, Arrangement.tsx, SamplePencil.tsx, sourceMonitor.css, trimMode.css, CODEX-TASK.md

Status: ready
Model: opus
Agents: claude-opus,cursor
Id: FIX-QA-1.6.12
Release: 1.6.12
Lane: A
Size: medium
Depends: REVIEW-1.6.12b-fixes
Owns: src/renderer/src/components/LyricsHost.tsx; src/renderer/src/components/lyricsPanel.tsx; src/renderer/src/components/MenuBarBindings.tsx; src/renderer/src/components/music/Arrangement.tsx; src/renderer/src/components/music/SamplePencil.tsx; src/renderer/src/components/sourceMonitor.css; src/renderer/src/components/trimMode.css; planning/app baselines for deliberate settings/profile/browser changes; scripts/health baseline (only per checkpoint 3); planning/reports/FIX-QA-1.6.12.md
Must-not-touch: stable install; docs/automation/exposed-commands.json
Patent: none known
Tests: typecheck; npm run qa:ui (pr matrix) once at the end; full npm test once before the last commit

# Goal
Close the blocking findings of planning/reports/QA-1.6.12.md so QA-1.6.12 can be re-run.

## Checkpoints
1. Design-token lint: replace raw fontSize/colour with tokens in the 7 listed files. Done when the lint check passes.
2. Visual diffs: explain settings/profile/browser diffs. Refresh baselines only for rows a deliberate, reviewed change touched (`node planning/app/restore-baselines.mjs` afterwards); fix real regressions. Done when settings/profile/browser rows pass or each remaining diff is justified in the report.
3. health:check: fix the new cycles/complexity where small (e.g. requiredVersion, onDrop); otherwise list each in the report and propose a reviewed `--update` for the manager. Never update the baseline silently.
4. Re-run qa:ui; then re-queue QA-1.6.12 (gated) for a clean run.

## Manager decisions
- browser real-clicks driver failure: ENVIRONMENT-BLOCKED for private drafts; investigate only why the driver exits 1 although all sub-checks are true.
- Nightly matrix and packaged key-vault check still needed in the re-run of QA-1.6.12.
