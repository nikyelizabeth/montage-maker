# FIX-QA-1.8.1-health-map
Agent: Claude
Result: done

- Extracted `joinFades` and `pushSharedPieces` from the clip callback in `audioEvents` (src/shared/montage/audio.ts); behaviour-preserving, gate not changed.
- `npm run health:check`: OK, no new serious regression (50 high-complexity, baseline 56).
- `npm run docs:map` regenerated docs/MAP.md; `npm run docs:map:check`: current.
- `npm run typecheck`: clean. `npm test`: tests 7116, pass 7104, fail 0.
