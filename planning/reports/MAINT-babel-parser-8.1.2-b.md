# MAINT-babel-parser-8.1.2-b

Agent: Claude
Result: done

## What / why
Upgraded dev dependency `@babel/parser` 7.29.14 -> 8.1.2 (MIT; used only by `scripts/check-boundaries.mjs` and `scripts/health/metrics.mjs`).

- Checkpoint 1: `check-boundaries.mjs` now wraps the parse and rethrows with the file name (`src/main/index.ts: Unexpected token ...`). `health/metrics.mjs` already recorded the file per parse error.
- Checkpoint 2: the task assumed a bare `>` in .tsx JSX text. The real cause was different: Babel 8 parses generic arrow functions `<T>(...)` in `.ts` files as JSX when the jsx plugin is on (the scripts intentionally parse every file with jsx, and `test/architectureScaffolding.test.ts` relies on JSX being detected in `.ts` model files, so I kept that). Codex decision: changed 15 arrows to `<T,>(...)` (type-only, no behaviour change) instead of changing the parser plugins.
  - src: main/index.ts (2), main/insertPresets.ts, main/render.ts, main/sealedOutput.ts, main/split.ts, shared/background.ts, shared/setup.ts, shared/montage/pasteAttributes.ts
  - test: musicDrills, panelStructure, panelOpacity, previewAddPanel, native/pluginSlotService (2), native/pluginStateService
- Checkpoint 3: licence row added to docs/DEPENDENCIES.md.

## Tests (real output)
- `npm run lint:boundaries`: runs clean (WARN mode, same figures as before: 1989 files, 2 violations, 8 cycles; ratchet ok).
- `npm run typecheck`: no errors.
- `npm test`: tests 4781, pass 4775, fail 0, skipped 6. (An intermediate attempt that switched jsx off for `.ts` files failed 2 architectureScaffolding tests; reverted.)
- `npm run build`: built OK.
- `npm run audit:release`: OK, `npm audit --omit=dev` total 0.
- `npm run health:check`: FAILS with 18 "NEW" items (cycles, high-complexity functions). Identical counts with `@babel/parser` 7.29.14 installed (checked with --no-save), so pre-existing baseline drift, not caused by this task. Follow-up for the owner of scripts/health baseline: review and `--update`.

## Not touched
Untracked `test/j2kProbe.scratch.test.ts` was already present; not committed.
