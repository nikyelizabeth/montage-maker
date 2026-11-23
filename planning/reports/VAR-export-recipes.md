# VAR-export-recipes — partial
Agent: Claude
Result: partial

## Done
- `src/shared/variations/exportPreset.ts`: `presetFor` (missing goal ref -> master settings + visible notice), `planVariationBatch` (one pinned job plan per selected variation, de-duplicated, unknown/empty refused, missing audio mix fails the whole batch closed), `variationFileStem` (`<base> - <variation>`, Windows-safe), `geometryOf`.
- `templates.ts`: five recipes (YouTube 16:9, TikTok/Reels 9:16, lyric, 1:1 teaser with window, clean) as ordinary overlays via VAR-core ops; no second preset system.
- `reframeProvider.ts`: `ReframeProvider`/`HighlightSelector` hooks, registry, `manualReframe` (per-clip `aspectFocus` overrides, clamped); `reframeModes()` = manual only until a provider registers. `slots.ts`: `TemplateSlot`/`LanguageSlot` readers.
- README updated. No codec/default/FFmpeg/network change.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/variationsExport.test.ts`: tests 6, pass 6, fail 0. `npm run typecheck`: clean.
Parity: preview resolver (`resolveVariation`) vs plan geometry (frame/duration/crop/focus) equal for 3 fixtures; pinned JSON byte-identical on repeat.

## Not done
- Enqueue wiring (renderer loop over `enqueueRenderJob`, one job per variation with `request.name = fileStem`, `collision: 'number'`) — never overwrites, uses existing protected/sealed job rules. `src/main/jobs.ts` needed no change in this design.
- Variation chip/selector in ExportNormal/ExportSetup, and the qaUi/shortcut/automation gate run (no UI changed yet).
- Teaser window works on panel-lane seconds; clips straddling the window stay whole (documented, no trim).
- `maxSeconds`/`highlights` are stored in the slot but not yet enforced at export.
- No separate test/variationsTemplates.test.ts (covered in variationsExport.test.ts).
Task stays `Status: ready`; STATE has the next action.
