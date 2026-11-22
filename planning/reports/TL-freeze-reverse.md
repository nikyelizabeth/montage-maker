# TL-freeze-reverse report
Agent: Claude
Result: partial (code + unit tests done; harness shots, preview/export compare, MAP regen moved to queue/4821b-TL-freeze-reverse-harness.md)

## Audit (CP1)
K4 constant freeze/reverse (speed.ts, edit.ts, ClipInspector) already works and was not rebuilt. Gap: no boomerang.
Recipe: `Remap.boomerang` = source seconds per leg (0.1..MAX_REVERSE_SOURCE=20). Not materialized: `remapTime` (shared by preview engine and export) ping-pongs whole source frames (period 2N-2) inside [in, in+leg], so turn-around frames show once. Silent (`clipAudible` false). Mutually exclusive with reverse/freeze/ramp (refusals). Original media/in untouched; clearing restores plain play. No derived media, so nothing new to encrypt. Older builds play forward. Project `requires` 'speed' stamped via migrate.ts.

## Changes
src/shared/montage/speed.ts, model.ts, edit.ts, migrate.ts; src/renderer/src/store/clipEdits.ts (applyBoomerang, one undo step); ClipInspector.tsx (toggle `boomerang-toggle` + leg field); test/boomerang.test.ts.

## Tests
`npm run typecheck`: clean. `node --import ./test/ts-hooks.mjs --test test/edit.test.ts test/speedRamp.test.ts test/speedRampMath.test.ts test/boomerang.test.ts`: tests 28, pass 28, fail 0. test/speed.test.ts: 3/3 pass.
Not run: full npm test/build, in-app harness (no shots yet).

## Follow-ups
queue/4821b-TL-freeze-reverse-harness.md. Help handoff for TL-help-tutorials: boomerang toggle in Speed section, silent, leg seconds.
