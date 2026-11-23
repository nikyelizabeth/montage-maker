# FIX-EXPRb-review (EXPRb1a)

Agent: claude-opus
Result: done

Journey status: no journey stage changed (Music Video picture modulation → Expressions row: Undo now behaves; no regressions).

## What / why
Fixes from planning/reports/UIREVIEW-EXPRb.md.

| Finding | Severity | Fix |
|---|---|---|
| Field draft never re-synced after Undo/Redo or Ctrl K; blur then re-committed the stale text | medium | `Row` in `src/renderer/src/components/expressions/ExpressionsSection.tsx` tracks the last seen `b.source`; when the stored source changes, the draft follows it (render-time derived state, no remount, so focus is kept after Enter) |
| On / Remove drift ~10 px lower when the error line appears | low | `src/renderer/src/components/music/modulation.css`: the row's TextField is `display: contents`; label / input / error line occupy grid rows 2/3/4 of column 1, On and Remove sit in row 3 (the input's row), `align-items: center`. The error line adds a row below and no longer moves the controls |
| Error text in other themes, long "?" help text, "?" box size | low | Not changed (review-loop cap: low polish goes to queue-hold per task's Manager decisions; no new review round) |

Touched modules: renderer expressions component, music modulation CSS, new test. No shared/expressions evaluation, no commands, no baselines.

## Tests (real output)
- New `test/expressionsSectionDom.test.tsx` (jsdom): edit → Enter commits; Undo → field shows `value`; blur adds no undo step and project keeps `value`. Verified it FAILS with the fix disabled (`AssertionError: field follows the undone source  + 'value * 0.5' - 'value'`) and passes with it.
- `npm run typecheck`: clean.
- Gate set + expressions tests (`expressionsSectionDom, expressions, expressionsWiring, ui/qaUi, shortcutSnapshot, automation*, uiSecurity*`): `tests 127 pass 127 fail 0`.
- Full `npm test` (CSS touched): `tests 7295 pass 7283 fail 0 cancelled 0`.
- `npm run docs:map:check` was stale → `npm run docs:map` regenerated (4 lines).

## In-app checks
Harness paused (planning/NO-APP-HARNESS). Alignment verified by the CSS grid placement and the DOM test asserting the field, switch and button are direct row children with the error line inside the field wrapper.

## Codex decision
Derived-state sync instead of keying the row on `b.id + b.source`: keying would remount the input on every commit and drop focus after Enter.

## Follow-ups
None queued (review cap reached; remaining low items are polish for queue-hold per manager decision).
