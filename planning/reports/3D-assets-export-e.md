# 3D-assets-export-e: 3D model library kind and timeline placement

Agent: Claude
Result: done

## What / why
`stageModelAsScene` existed but `.glb/.gltf/.obj` could not enter the library. Added a `model3d` media kind and the placement call site.

## Changes (modules touched)
- `src/shared/types.ts`: `MediaKind` gains `'model3d'`; new `MODEL3D_EXTS` (`.glb .gltf .obj`). `scene3dImport.MODEL_IMPORT_EXTS` now aliases it.
- `src/shared/filter.ts`: `classifyPath` maps model extensions to `model3d`.
- `src/main/scan.ts`, `src/main/metaCache.ts`: `classify` returns `model3d`; the scanner does not probe it (no media streams), records no duration.
- Ripple fixes for the wider union: `shared/timeline.ts` (model uses photo duration), `shared/library.ts` (group "3D models"), `interchange/model.ts` (exported as a still), `main/render.ts`, `Thumb.tsx`, `FilterBar.tsx`, `MediaLibrary.tsx`, `montageSections.tsx`, `LibraryView.tsx` (label, count, side filter "3D models").
- Placement: `main/scene3dImport.ts` `stageOverlayModel` (siblings are only the files the user picked); `main/overlays.ts` `probeOverlayFiles` now also returns `models`; preload type updated; new `shared/montage/modelLayers.ts` (`modelLayer`, `modelNotice`); `renderer/store/layers.ts` `addLayerFiles` adds a layer carrying `threeD` (no media item) and shows the notes via `pushToastNotification`.
- Protected imports use the existing `startImport` copy path (`encryptVerified`), so sealed bytes only.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/library-model3d.test.ts test/scene3d-export-main.test.ts`: tests 9, pass 9, fail 0 (includes: .glb imported into an encrypted Library is a sealed object and no plaintext marker under lib/data/work; layer carries `threeD`; notes reach the notice).
- `npm run typecheck`: clean.
- `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`: tests 113, pass 113, fail 0.
- `test/uiReachability.test.ts test/emptyStates.test.ts` (+ missing filter/timeline files ignored): 12/12 pass.
- `npm run docs:map`: regenerated docs/MAP.md.
- Full `npm test`/build not run (not the last commit of a release stage).

## Deviations / notes
- No in-app harness screenshot: the only visible UI change is a "3D models" side-filter row and label; not shot.
- The file picker's "Photos, GIFs and videos" filter was not extended; models are reachable through its "All files" entry. Follow-up if wanted: add a "3D models" picker filter (src/main/index.ts) and a thumbnail/preview for the kind (3D-UI).
- Help page for importing models is not written (3D-UI owns viewport/inspector docs).

## Follow-ups
Picker filter + help page + model thumbnail (3D-UI task).
