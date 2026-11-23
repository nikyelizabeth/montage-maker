# VAR-export-recipes report
Agent: Claude
Result: done

## What
- CP1: preset refs with master fallback notice, batch plan, parity geometry (`src/shared/variations/exportPreset.ts`).
- CP2: five templates, manual reframe, provider/slot hook interfaces; renderer `enqueueVariationBatch` (one job per variation, name `<base> - <variation>`, collision `number`, a failed job does not stop the others).
- CP3: "Export variations…" mode in the Variations manager (`VariationsDialog.tsx`): pick variations (all pre-selected), Export queues one job each, fallback notices and failures shown. Shared ui components only; no change to export defaults, FFmpeg or exposed commands.

## Tests (real output)
- `npm run typecheck`: clean.
- `qaUi + shortcutSnapshot + variationsExport`: 20 tests, 20 pass, 0 fail.
- `automation*.test.ts + uiSecurity*.test.ts`: 99 tests, 99 pass, 0 fail.
- Not run: full `npm test`, no CSS/tokens were changed. No in-app harness screenshot of the new dialog.

## Deviations / follow-ups
- Export entry point is the Variations manager rather than the Normal/Advanced export window (smaller, does not touch the 1205-line ExportSetup). Output target is the default one; the per-variation export goal comes from the variation's `exportRef`, otherwise the project's render settings.
- No in-app screenshot or help page for the new button (docs/help is lane B).
