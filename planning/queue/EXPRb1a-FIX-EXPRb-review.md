# Task

Status: queued
Model: opus
Agents: claude-opus
Id: EXPRb1a-FIX-EXPRb-review
Release: 1.8.4b
Lane: A
Size: small
Depends: UIREVIEW-EXPRb
Owns: src/renderer/src/components/expressions/ExpressionsSection.tsx, src/renderer/src/components/music/modulation.css, test for ExpressionsSection (new, small), planning/reports/EXPRb1a-FIX-EXPRb-review.md
Must-not-touch: native/, src/shared/expressions (evaluation), planning/reports/fidelity/SIGNOFF.md, baselines
Platform fit: Reuses shared TextField/Switch/Button; no new pattern.

# Goal
Fix the findings in planning/reports/UIREVIEW-EXPRb.md.

## Checkpoints
1. Draft re-sync (medium): in `Row`, when `b.source` changes from outside the field (Undo/Redo, Ctrl K), `draft` follows it. Simplest: key the row on `b.id + b.source`, or sync state when not focused. Done when a test edits, undoes, and the field shows the previous text and blur does not re-commit it.
2. Alignment (low): `.expr-row` controls (On, Remove) align to the top of the input so they do not move when the error line appears. Done when the CSS aligns `align-items: start` and the error line sits below without shifting them (check by CSS test or mockup shot; harness may be paused).
3. `npm run typecheck`, then `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts` plus your new test. CSS touched: full `npm test` before the last commit.

## Manager decisions
- Expressions stay scalar, own dialect, errors fall back to the setting's own value; no new commands.
- Review-loop cap: remaining low polish goes to queue-hold, no further review round.
