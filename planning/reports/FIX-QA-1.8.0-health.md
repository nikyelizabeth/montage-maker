# FIX-QA-1.8.0-health

Agent: Claude
Result: done

## What / why
`npm run health:check` failed with 4 new serious regressions (QA-1.8.0). Behaviour-preserving extraction only; baseline not touched. The metric counts nested functions separately, so the fixes move direct-body branches into helpers.

- `timelineViewPointerMove.ts::applyTimelinePointerDrag`: text, layer, bgshift and stretch drag branches moved to `dragMoveText/Layer/BgShift/Stretch`.
- `ModelDialog.tsx`: the three kind ternary chains (title, remove title, remove word, not-in-version) became a `KIND_TEXT` table.
- `LibraryView.tsx::Browser`: `useMeaningMatches` hook, `placeBreadcrumbs`, `placeFolder`.
- `TextPanel.tsx::TextInspector`: `buildScopeOptions`, `scopePatch`, `scopeValueOf`, `captionRefs`, `isFittedText`.

## Tests (real output)
- `npm run health:check`: "Health check OK: no new serious regression" (50 high-complexity functions, baseline 56).
- `npm run typecheck`: clean.
- full `npm test`: tests 7020, pass 7008, fail 0.

No UI change, so no screenshots.
