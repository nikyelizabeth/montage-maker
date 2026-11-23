# nodecomp — node view of compositing (core)

Pure TypeScript (no Electron/React/DOM). The node graph is a **view** of the same overlay-layer data, never a second truth.

## Public interface (`index.ts`)
- `graphFromLayers(layers)` -> `{graph, unmapped}`; `layersFromGraph(graph)` -> `{ok, layers} | {ok:false, reason}`; `viewMode(graph)` -> `layers | node-only` (+reason for the badge). Supported set: plain media overlays on the frame (position, size, rotation, opacity, blend, time range, `in`, hidden, locked, name). Shape/preset/adjustment, scoped (scene/panel/clip), masks, key, fades, link, sound, keyframes, 3D layers are refused with a reason (layer view stays authoritative).
- `evalGraph(graph, t, {width, height, resolveSource, cache?, cancelled?})` — the one evaluator. CPU, RGBA8 straight alpha, deterministic (nearest sampling, fixed node order). Missing sources are listed in `notes`.
- `NodeCache` — per-node results keyed by content hash (params + input hashes + source content key + size + active state). Memory only, LRU by bytes.
- `validateGraph` — refuses cycles, wrong arity, NaN/out-of-range, duplicate ids, oversize.

## Nodes
`source` (pixels via caller's `resolveSource`; never disk), `solid`, `place` (box+rotation+opacity+time window), `merge` (blend registry of `montage/blendOps`, W3C formulas), `output`.

## Security
Nothing is written to disk or a shared cache. Source pixels are held only for one `evalGraph` call. Callers MUST `cache.clear()` on lock / profile close (zero-fills). Decoy/locked profiles: no graph or cache is created by this package.

## Not done yet (declared)
Node-view UI, Ctrl K commands (`commands.ts`/`menuModel.ts`), project persistence of node-only graphs, GPU path (gated like scene3d GPU), parity against the Canvas/FFmpeg layer view on real media, 3D layer node.
