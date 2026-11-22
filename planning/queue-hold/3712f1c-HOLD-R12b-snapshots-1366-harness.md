Status: queued
Model: opus
Agents: claude-opus
Id: HOLD-R12b-snapshots-1366-harness
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-snapshots-fix
Owns: planning/app/checks/mixer-snapshots.mjs, src/renderer/src/components/music/snapshotPanel.tsx, src/renderer/src/ui/DetailsMenu.tsx (only if the cause is there), planning/app/shots/*snapshots*, planning/reports/HOLD-R12b-snapshots-1366-harness.md
Must-not-touch: native/, any baseline, planning/reports/fidelity/SIGNOFF.md
Tests: planning/app/checks/mixer-snapshots.mjs (1366x768 + 1440x900), npm run typecheck

# Goal
Visual-polish / harness item parked by UIREVIEW-R12b-snapshots-fix (review-loop cap reached). At 1366x768 the
mixer-snapshots check throws in the per-theme C2 loop (line 274): after `look(theme)` + `openMenu`,
`[data-testid="mixer-snapshots-panel"] .mixsnap` is null (TypeError reading scrollHeight). Reproduced 2/2 on 2026-11-21;
1440x900 passes 27/27. The builder (35c96f7d9) reported 27/27 at 1366.

## Checkpoints
1. Find the cause: log `d.open`, panel visibility/height and presence of `.mixsnap` after `look()` at 1366 (Activity list
   open, 8 snapshots). Done when the report states whether the panel really disappears (product) or the check races.
2. Fix the smallest side (product: panel shows again after an appearance change; harness: wait/reopen correctly).
   Done when the check is passAll at 1366x768 and 1440x900 twice each, and the many-light/hc-1366 shots are Read.

## Manager decisions
- Never weaken C1/C2 or the journey checks to make the run green.
- Product change only inside the snapshot panel / DetailsMenu measure path; no layout redesign.
