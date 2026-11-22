# IMG-retouch (IS-2 retouch core)
Agent: Claude
Result: done

## Ledger (checkpoint 1)
Tools -> stack ops -> VOR: clone, heal, spotHeal, dodge, burn, blur, sharpen, smudge = additive `retouch: RetouchOp[]` on `QuickEditStack` (`src/shared/imageRetouch.ts`); VOR `image.retouch.<tool>` generated in `src/shared/vor/imageRetouchOps.ts` (declared like the filters, not merged into OPERATIONS). One implementation `applyImageRetouch` for preview and export (`applyQuickEdit` in `src/main/imageStudio.ts`: after colour + local adjustments, before the filters).

## What
- Engine (pure CPU, RGBA8, in place, alpha untouched): coverage from the shared brush engine (`rasterizePaint`: radius, hardness, pen pressure), bilinear-sampled, so a retouch brush feels like the mask brush. Clone = offset copy; Heal = clone + tone match to the ring around the spot; Spot heal = auto source (best of 16 neighbouring offsets by ring match, deterministic); Dodge/Burn = tonal-range weighted (shadows/midtones/highlights); Blur/Sharpen = local box blur / unsharp; Smudge = stamped carried-colour drag. Every size/position is a ratio of the picture.
- `cleanRetouch` hostile-input reader (unknown tools dropped, numbers clamped, duplicate ids renamed, 32 strokes, 256 points). `isIdentityQuickEdit` aware; old stacks load unchanged.
- Budget: export gate adds `IMAGE_FILTER_EXTRA_BYTES_PER_PIXEL` when strokes are active (one transient region per stroke, at most the picture).
- UI: `imageRetouchUi.tsx`, new **Retouch** tab (tool, size, hardness, strength, tones, source point via click/Alt-click, Undo last stroke, per-stroke enable + Remove). Help `docs/help/image/retouch.md` + shot, README/image-studio links, offline help + coverage + MAP regenerated.
- Undo: Image Studio has no stack history (existing design); each stroke is an independent entry, "Undo last stroke" removes the newest, Remove/untick/Reset as for filters.
- Protected media: no new IO; retouch runs in the existing in-memory `applyQuickEdit` path and protected stills still refuse plain export; nothing written to a shared cache.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/image-retouch.test.ts`: 12 pass, 0 fail (tools/clean, hostile input, neutral/identity, clone, heal vs clone tone, spot heal removes blemish + deterministic, dodge/burn/range, blur/sharpen, smudge, undo = removal restores original pixels, 200 px vs 800 px preview/export mean abs diff <= 4, budget gate).
- Harness `planning/app/checks/image-retouch-ui.mjs` via hw.ps1 (after `npm run build`): ALL PASS (17 checks: dodge drag changes preview pixels, undo restores them, blur + burn strokes listed, reset clears). Shot `planning/app/shots/image-retouch-mirage-1366x768.png` (copied to `docs/help/image/images/image-retouch-mirage.png`).
- Full `npm test`: tests 6933, pass 6921, fail 0, skipped 12. `npm run build` ok.

## UI self-check (no mockup board for this tab)
Looked at the shot: tab row, tool select, sliders, list and buttons use shared components. Difference: with five tabs the segmented control runs to the right edge of the 300 px panel at 1366x768 (the "Retouch" label is not clipped but touches the edge) -> follow-up polish, not fixed.

## Deviations / not done
- Shot Mirage 1366x768 only; desktops 2/3/4 and other themes not run.
- Spot heal source is chosen from pixels, so preview and a full-size export can pick a different neighbour on very detailed pictures (documented in help and module header).
- Liquify, face-aware retouch, generative removal, warps stay deferred (90-DEFERRED); the custom brush designer too.
- Nothing added to exposed-commands.json; no new IPC channels.
