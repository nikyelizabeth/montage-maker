## STATE (updated 2026-11-19 by claude-opus)
Last commit: (this commit) REVIEW-1.6.17 report
Done: cp1, cp2
Next action: none; FIX-REVIEW-1.6.17-ml (queue/0400z1m) runs once lane B 146321efc is on develop, then QA-1.6.17
Failing: none (report-only; no code changed)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: REVIEW-1.6.17
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-debt, FIX-laneb-integration-burnin-slider-cmdmap, FIX-copy-chapter-list-brand-neutral, FIX-laneb-allowlist-marker-ids, FIX-laneb-integration-coverage-allowlist, FIX-CE-burn-in-review, UIREVIEW-CE-burn-in-fix, CE-help-i18n-extract, UIREVIEW-FIX-CE-credits-roll-review, UIREVIEW-CE-burn-in, UIREVIEW-CE-credits-roll, UIREVIEW-CE-waveform-meters, UIREVIEW-CE-generators, FIX-CE-generators-review, UIREVIEW-CE-generators-2, R14-cut-beat-K7-ui2, CE-entry-points-design, FIX-CE-3pt-ui-review, FIX-CE-sync-lock-review, UIREVIEW-CE-sync-lock-fix, FIX-CE-sync-lock-polish, CE-subclips-ranges1a-FIX-subclip-markers-ui, UIREVIEW-CE-edit-index, CE-generators, CE-keyboard-first, CE-credits-roll, CE-waveform-meters, CE-slowmo-conform, CE-clip-normalize, CE-burn-in, CE-marker-export
Owns: planning/reports/REVIEW-1.6.17.md, small fixes inside files touched by the release
Must-not-touch: stable checkout/data, runner files
Tests: npm run typecheck; targeted tests of any fixed file
Common: COMMON.md

## Goal
Review every commit since the previous release against the task files, security first (protected media in waveforms/thumbnails/subclips, new persisted fields and migrations, preview/export parity of J/L, disable, generators, burn-in, conform, normalize). Fix small issues; queue the rest as `3799a91..` follow-ups before QA.

## Checkpoints
1. `git log` since the previous release; table commit -> task -> acceptance met / not met. Done when every Depends task has a row.
2. Fix or queue findings; record accepted findings and deferred risks in HANDOFF. Done when the report ends with `Result: done|partial`.
