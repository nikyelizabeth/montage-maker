## STATE (updated 2026-11-20 by Claude)
Last commit: (cp1 commit pending)
Done: cp1 (cycle broken: leaf modules frameGrid.ts, backgroundSound.ts; normalizeGain moved to clipLoudness; health:check no longer reports a NEW cycle)
Next action: cp2 reduce complexity: TimelineView current 54->49, ClipInspector 53->48, audio.ts anon#23 48, migrate deriveRequires 48, parseTimelineView 46->44, segmentKey 42, onKeyDown 41, LibraryView browserShellMain 40 (9th, not in task text).
Failing: health:check (8 complexity regressions, cp2)
Files in progress (uncommitted): none after cp1 commit

# Task
Status: ready
Model: sonnet
Agents: claude-opus,claude,cursor
Id: FIX-QA-1.6.17-health
Release: 1.6.17
Lane: A
Size: medium
Depends: QA-1.6.17
Overlap-ok: yes (manager 04:16)
Owns: src/shared/ (cycle), src/main/segmentGraph.ts; src/shared/montage/audio.ts; src/shared/montage/migrate.ts; src/shared/timelineView.ts; src/renderer/src/components/TimelineView.tsx; src/renderer/src/components/ClipInspector.tsx; planning/reports/FIX-QA-1.6.17-health.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md
Must-not-touch: native/; encryption; runner/release scripts; docs baseline `--update` without review
Tests: npm run health:check passes; typecheck; tests covering touched files; full npm test once before the last commit

# Goal
`npm run health:check` failed with 8 new regressions: a new 42-file src/shared dependency cycle (background/convert/estimate/.../montage/*/types), complexity grew in TimelineView `current` 49->54, ClipInspector 48->53, parseTimelineView 44->46, new >40: montage/audio.ts anonymous#23=48, migrate.ts deriveRequires=48, segmentGraph.ts segmentKey=42, TimelineView onKeyDown=41. Behaviour-preserving extractions; find the cycle edge added since the last green baseline (git log) and break it. Do not `--update` the baseline to pass.

## Checkpoints
1. Break the new cycle. Done when health:check reports cycles at baseline (11).
2. Reduce each function back to baseline or below 40. Done when health:check passes.
