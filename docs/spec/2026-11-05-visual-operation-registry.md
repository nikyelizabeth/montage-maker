# Visual Operation Registry (VOR), Stage A (SA1)

Status: types and a registry of today's operations. **No product behaviour or render output changes**: nothing reads the registry at render time. Source: `docs/roadmap/ADDENDUM-ENGINE-ARCHITECTURE-2026-11-04.txt`, the hardware-adaptive addendum (owner 2026-11-04 17:33) and the out-of-core update in `architecture-readiness.md` (18:40). Rendering context: [rendering architecture](2026-11-04-rendering-architecture.md) section 6 (ENG-A).

Code: `src/shared/vor/types.ts` (types), `src/shared/vor/registry.ts` (`OPERATIONS`, `operation`, `backendFor`, `skippableOnPlayback`). Tests: `test/vor.test.ts`.

## 1. What an operation declares
| Field | Meaning |
|---|---|
| `id`, `version` | Stable id (`look.sepia`, `blend.screen`, `transition.tunnel`, `composite.opacity`, `transform.affine`, `geometry.crop`, `text.render`). Bump `version` when its maths or graph changes. |
| `params` | Typed: `unit` (ratio, degrees, seconds, hex-colour, enum ...), `min`/`max`, `default`, and the `drivers` that may set it. |
| Parameter drivers | `constant`, `keyframes`, `automation`, `analysis-track`, `midi-event`, `live-meter`. Today only `constant` and `keyframes` exist in the product; the rest are reserved names for later stages. |
| `colourSpace` | `display-rgb8` (what both sides do today), `linear-light`, `source-native`. |
| `alpha` | `preserve`, `premultiplied-in`, `generates`, `ignores`. |
| `time` | `none`, `per-frame`, `temporal-window`, `stateful`. |
| `determinism`, `tolerance` | `bit-exact`, `tolerance` or `non-deterministic`; tolerance is the ARCH-3 gate (mean abs diff < 3/255) plus a recorded known difference. |
| `cost` | Class (trivial..heavy) and weight relative to one simple colour filter; the look weights equal `lookCost` in `filters.ts`. |
| `live` | `safe`, `reduced-quality`, `offline-only`. |
| `outOfCore` | `per-pixel` (optionally needs frame coordinates, e.g. vignette), `neighbourhood` with halo size, `geometric-roi` (affine/crop/perspective mapping), `global-statistics` (analysis pass), `temporal-window`, `whole-frame-only` with its limit. |
| `previewVariant` | Whether playback may skip it (export never skips) and whether a cheaper approximation exists at reduced preview resolution. |
| `impls`, `cpuPath` | Preview and export implementation (file + symbol) per backend, and the CPU path (FFmpeg) or an explicit fallback. |
| `parity` | Id of the parity fixture. |

## 2. Backend capability levels
`native`, `optimised`, `offline-only`, `fallback`, `unsupported` (`BackendLevel`). Backends: `preview-canvas`, `preview-webgl`, `ffmpeg`, `cpu`. Every operation today is `native` on FFmpeg, which runs on any machine (no GPU needed); `cpu` has no separate backend yet, so `backendFor(op, 'cpu')` is `unsupported` and FFmpeg is the declared CPU path. A GPU is never required for a core feature.

## 3. Registered operations (29)
- 11 looks: `look.colorBoost|contrastSharpen|sepia|invert|vignette|bwContrast|warm|cool|chromatic|grain|softGlow`. Preview: `cssFilter` (compositor) or `filterGL` (shader-only filters); export: `ffFilter`. Out-of-core: per-pixel, except `contrastSharpen` (neighbourhood, halo 2 px), `chromatic` (neighbourhood, halo scales with strength), `softGlow` (neighbourhood, halo 3 px); `vignette` and `grain` need frame coordinates.
- 5 blend modes: `blend.normal|screen|multiply|add|overlay`. Preview `COMPOSITE` (blendOps.ts), export `FF_BLEND` (bgSegments.ts).
- `composite.opacity`, `transform.affine` (preview `paint`, export `visualChain`), `geometry.crop` (shared `panelCrop`), `text.render` (preview `drawTextBlock`, export `renderTextImages`; whole-frame-only).
- 9 transitions: `transition.dissolve|fade|spiral|pulseZoom|radialWipe|breathe|tunnel|lumaWipe|lumaWipeInverse`. Preview `transitionGL`, export `joinGraph` or `shapedGraph`. Params follow `txSettings`.

## 4. Parity fixtures
`docs/benchmarks/parity-fixtures.json` has one entry per operation id. `harness: "ready"` entries are run by `planning/app/checks/arch3-parity.mjs` (the 9 looks, opacity, blend.normal through existing P2/P3). `needs-harness` entries (blend screen/multiply/add/overlay, transform, crop, 9 transitions, text) are defined but the H1 helper cannot build them yet; they are listed as open in the script's output and are **not** counted as passed. `test/vor.test.ts` fails if an operation has no fixture, a fixture has no operation, or a referenced file/symbol is missing.

## 5. Rules
- Adding a filter, blend mode or transition kind without registering it fails `test/vor.test.ts`.
- The registry must stay data only until a later stage (SA2) makes a render plan consume it.
- Preview-skipping applies to playback only; export always renders every operation at full quality.
