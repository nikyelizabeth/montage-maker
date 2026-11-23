# 3D-assets-export — report

Agent: Claude
Result: partial (pure modules done and tested; main-process wiring moved to follow-up 2150a12b-3D-assets-export-b-render-feed.md)

## What
New pure TypeScript under `src/shared/scene3d/` (no Electron/DOM, no new dependency, so no DEPENDENCIES.md change):
- `import/` — glTF 2.0/GLB parser (`gltf.ts`), OBJ+MTL parser (`obj.ts`), limits, `importModel` dispatcher, FBX refusal.
- `extrude.ts` — contour/glyph extrusion with holes, path flattening.
- `motionBlur.ts` — temporal supersampling in linear light on top of `renderCpu`.
- `trackingHandoff.ts` — consumer for JSON `montage.tracking-handoff` v1 -> existing `camera.*` tracks.
- README updated (sections for each + remaining gaps). `docs/MAP.md` regenerated; `docs:map:check` prints "docs/MAP.md is current."

## Checkpoints
1. Licence check: own parsers, no third-party code, so nothing to license; Draco/meshopt refused ("compressed model not supported"); FBX refused with `FBX_REFUSE_MESSAGE`. Done.
2. Parsers + extrude + blur + hand-off schema: done with fixtures. Export feed into `src/main/render.ts`: NOT done (follow-up).
3. Typecheck + targeted tests + MAP: done. Commit: see CODEX-LOG.

## Evidence
- `node --import ./test/ts-hooks.mjs --test test/scene3d-extrude.test.ts test/scene3d-import.test.ts test/scene3d-export.test.ts test/scene3d.test.ts test/scene3dProject.test.ts` -> tests 42, pass 42, fail 0.
- `npm run typecheck` -> clean (no output after `tsc --noEmit`).
- Not run: full `npm test` / build (not a stage end, no CSS); qaUi (no UI or command change).

## Security notes
Importer never reads disk or network; `data:` base64 or plain relative paths passed to a caller `resolveResource` (tests: http, file:, `..`, `%2e%2e`, drive, absolute all refused). Size/vertex/triangle/node limits refuse, never truncate. Nothing is persisted; cancel returns null.

## Codex/Claude decisions
- Textures: PNG/JPEG decoding is injected (`decodeImage`), not bundled in shared code; without it the importer lists the texture as not applied.
- Extrusion has no bevel (declared in README).
- Tracking paths longer than `maxTrackKeys` (200) are refused unless `decimate` is set, then noted.
- Skins/morphs/animations/cameras/lights in glTF are reported in `notes`, not imported.

## Follow-ups
- `planning/queue/2150a12b-3D-assets-export-b-render-feed.md` (import staging, export feed + parity/cancel tests, decodeImage adapter).

## Pre-existing dirty files (not mine, not committed)
docs/HEALTH.md, docs/journeys/results/*, planning/* edits from the runner.
