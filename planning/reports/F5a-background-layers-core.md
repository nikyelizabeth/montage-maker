Task: F5a-background-layers-core · Result: done

Changes:
- src/shared/montage/background.ts: BackgroundRule gets opacity/blend/enabled and `layers` (upper layers, bottom first; layer 0 is the rule itself, so existing projects are unchanged). New `backgroundStacks` (resolves layers, per-layer pick scope `scope~k`), `BgLayer`, `drawnLayers`, `itemsCoverScene`, normalisation of layers; `singleColorBackground`/`sceneBaseColor` aware of `bgLayers`.
- src/shared/montage/bgLayers.ts (new): pure layer-list edits (add/remove/move/patch), MAX_BG_LAYERS = 8.
- src/shared/montage/model.ts, effects.ts: `Scene.bgLayers` (resolved, set only when compositing is needed); resolver uses stacks; usesPicks sees layers.
- src/main/bgSegments.ts: `planStack` + composite piece (`comp`) + `stackJob` (FFmpeg `blend`, 8-bit alpha like panel opacity); `bgPiecesToMake` orders layer pieces before composite.
- src/main/render.ts: encodes composites after their layers' files are joined; estimator counts stack work.
- src/shared/estimate.ts: `stackMpf` cost per layer.
- src/renderer/src/preview/backgrounds.ts: preview composites layers (own canvases and video elements per layer, shownAlpha + canvas blend).
- src/shared/oplayer/defs.ts: background.addLayer / removeLayer (destructive) / moveLayer / setLayer.
- test/bgLayers.test.ts, test/bgLayersOps.test.ts (new); test/assistantSuggest.test.ts (destructive set now includes background.removeLayer).

Commits: 06f2836 Backgrounds: multiple layers with opacity (core, export, preview)

Checks: typecheck clean; full `npm test` passed (exit 0); `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- Layer list stored as `layers` inside the scope's background rule rather than a new effects key (avoids touching every EffectCategory table); the whole list follows that rule's Inherit/Override/Off.
- HDR exports blend layers in the output signal space (layers are already converted before compositing).
- Preview does not pause a covered background while layers are stacked.
- No layer-editing UI (not in scope); ops only.

In-app checks: none (no UI added).

Manual checks needed: none yet; visually check a stacked background in preview vs export once a UI exists (or via assistant ops).
