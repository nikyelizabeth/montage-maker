# Task

Status: queued
Model: sonnet
Agents: claude
Id: 3715c1b1c-POLISH-hw-insert-tooltip-readout-overlap
Release: 1.6.12 follow-up (visual polish, not a release blocker)
Lane: A
Size: small
Depends: UIREVIEW-3715c1b1a
Owns: src/renderer/components/music/fx/InsertEditor.tsx (shared-mode icon Tooltip only), src/renderer/components/Tooltip.tsx and src/shared/popover.ts (only if an optional prop is needed; defaults unchanged), test/hardwareInsertEditor.test.tsx, test/popover.test.ts, planning/app/checks/hw-insert-shared-warning.mjs, planning/app/shots/hw-insert-*, planning/reports/3715c1b1c-*.md
Must-not-touch: every other Tooltip caller's behaviour, tokens, baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Visual polish from planning/reports/UIREVIEW-3715c1b1a.md N1 (low). Music › mixer › Effects on <track> › Hardware insert, Ping row: the shared-mode warning tooltip (side="above") covers the tail of the round-trip readout ("812 samples (18.4 ms at 44.1 kHz)") and the tops of the Send/Return level knobs/labels while open. It must not hide the readout or the rate warning.

## Platform fit
Reuses: shared Tooltip/popover placement. Registers: nothing. Specialised: none. New shared pattern: no (at most one optional prop with default unchanged).

## Manager decisions (already made by the reviewer)
- Keep the tooltip text and icon; do not move the rate warning or the readout (would change the existing "Not compensated" pattern).
- Preferred fix: place the tooltip so it clears both lines (e.g. to the right of the icon, or right-aligned / narrower wrap). Any new Tooltip option is optional with the old default.
- Review-loop cap: this is polish; no further UIREVIEW round unless the manager asks.

## Checkpoints
1. Tooltip placement fix. Done when: harness `hw-insert-shared-warning.mjs` gains a gated check "<theme>: tooltip does not cover the round-trip readout" and it plus all existing checks PASS at 1366x768, 1366x768 150 % and 1440x900 (5 themes).
2. Gray/Pink at 150 %. Done when: the 150 % run covers all 5 themes, passAll true, shots Read.
3. Tests: `node --import ./test/ts-hooks.mjs --test test/hardwareInsertEditor.test.tsx test/popover.test.ts` green, `npm run typecheck` clean; full `npm test` before the last commit (touches shared UI). Report with a before/after table; commit (git add -f for planning files).
