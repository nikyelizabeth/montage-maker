## STATE (updated 2026-11-21 by claude-opus)
Last commit: (this commit) UIREVIEW-R12b-snapshots: independent review, FAIL (0 high, 3 medium) -> 3712f1a fix + 3712f1b review
Done: 1, 2, 3
Next action: none (task done); runner promotes 3712f1a-FIX-R12b-snapshots-review.
Failing: planning/app/checks/mixer-snapshots.mjs S2 (panel top 458 vs header bottom 460, both sizes) - fixed by 3712f1a
Files in progress (uncommitted): none

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-snapshots
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-snapshots
Owns: planning/app/checks/*snapshots*.mjs, planning/app/shots/*snapshots*, docs/help/music/mixer-snapshots.md, docs/help/music/images/mixer-snapshots*, src/shared/offlineHelpPages.generated.ts, src/renderer/**/music/**/snapshot*, planning/reports/UIREVIEW-R12b-snapshots.md
Must-not-touch: src/main/mixerSnapshotTemplateStore.ts protection rules; src/shared/music/mixerSnapshotModel.ts format; stable checkout/data; runner/release scripts
Patent: none known
Tests: npm run typecheck; test/mixerSnapshot.test.ts; test/mixerSnapshotTemplates.test.ts; planning/app/checks/mixer-snapshots.mjs (1366x768 + 1440x900)

# Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the mixer Snapshots menu added by R12b-snapshots
(see planning/reports/R12b-snapshots.md): Mix A/B, selected-strip A/B, Name + Save mix + Save as template, saved-mix rows
(Recall, Compare, Update, Rename, Remove) with the Compare table, Templates list (Apply, Remove, "protected" tag).
No board exists for this menu: review against docs/spec/ux-guidelines.md and the other mixer menus (view options, VCA menu).

## Checkpoints
1. Run planning/app/checks/mixer-snapshots.mjs at 1366x768 and 1440x900 (7 theme shots each), Read the shots. Done when the
   difference table (element | expectation | app | fixed / reason) is in the report.
2. Usability: the "Snapshots" summary looks like plain text next to "..." (no button chrome) - judge discoverability; the
   per-strip A/B row (only with exactly one strip selected) - judge whether it also needs a place on the strip; keyboard Tab
   order and focus rings inside the panel; panel height with many snapshots (scrolls at 70vh). Done when the verdict names each.
3. Verdict + at most ONE fix task (review-loop cap) for high/medium differences.

## Manager decisions (carried over from R12b-snapshots, claude-opus)
- Hosted plugin slots are not part of a snapshot (strip presets cover plugin state); listed under Limits in the help page.
- Templates match strips by name; protected templates are stored sealed only and applied only to protected projects.
- Recall/A-B/Apply are one batch of ordinary mixer commands; locked strips are skipped and reported, never forced.
