# AI mix tools (MX-11–13) — written design

**Release:** 1.8.5  
**Companion report:** `planning/reports/AU-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** proposed `5017-MX11-gain`, `5018-MX12-masking`, `5019-MX13-assistant` → one surface **AU-mix-tools**

## Goal

One **Mix tools** surface that covers auto gain staging (MX-11), masking detection (MX-12), and a mix/master assistant plan (MX-13). Suggestions apply as ordinary undoable mixer/clip edits — **never** a second mix path or a cloud-only black box.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Sidechain ducking | `keyFrom` / sidechain `key` on compressor/gate (`keyRouting.ts`, audioProtocol v31+); strip UI |
| Clip gain + envelope | `clipGain.ts`, `setClipGain` / `setClipEnvelope`, commands `music.clipGain` |
| Built-in FX pack | `audioInserts.ts` `INSERT_TYPES` (eq…hardware) |
| Reference match (adjacent) | `referenceMatch.ts`, mastering loudness match — **not** MX-11–13; keep separate |
| Shared analysis cache | music `analysis.ts` / `AnalysisCacheMaps` — RMS/loudness-style analysers register here |

## Model

```
analyseMix(projectSnapshot, options) -> MixAnalysis   // local, cacheable
planMixTools(analysis, goals) -> MixToolsPlan         // gain + masking + assistant steps
applyMixToolsPlan(plan) -> undoable music edits
```

| Capability | Behaviour |
|---|---|
| Auto gain staging | Propose clip/track gain moves toward headroom targets; user applies |
| Masking | Flag frequency collisions between track pairs; propose EQ/gain suggestions |
| Mix/master assistant | Ordered plan of suggestions with explain strings; never auto-writes without user apply (or explicit opt-in batch) |

All three share one panel / command family (`music.mixTools*` registry ids — **not** added to `exposed-commands.json` this cut).

## Analysis-cache reuse (binding) — senior-engineer amend

- Loudness / spectral / masking reuse the **shared** analysis-cache registry and existing `AnalysisData` shapes; never a parallel “mix analysis DB”.
- Masking stays inside `ANALYSIS_CAPS.bands` (8) unless `AnalysisData` gains an additive optional field that `validateAnalysisData` accepts (own review if so).
- Protected analysis stays private; clear through `clearPrivate` on lock; never `snapshotShared`.
- Real-time audio thread **never** waits on analysis IPC/disk; analysis runs off the RT thread.
- Video-only projects never start the audio service for mix tools.

## AI / network — senior-engineer amend

- Default = **local** heuristics over cached analysis.
- Cloud text refine: `CloudClient` with `optIn === true`, sealed `cloud.bin` keys, `allowsProtected()` **hard refuse** (no media upload via cloud.ts). Model weights via `models.ts` opt-in + hash pin.
- Decoy: new panels/IPC fail closed on existing usable/deny path; no new channel; `music.mixTools*` stays **internal** (not in `exposed-commands.json`).

## Persistence

- Optional additive project fields for saved plans / user prefs only; no destructive migration.
- Applied edits are normal clip/track params (already in project model).

## Modules

| Module | Verdict |
|---|---|
| Mixer / inserts / clip gain | **reuse** |
| `src/shared/music/mixTools*.ts` | **new** pure types + planners |
| `MixAssistant*.tsx` | **new** UI (lane A) |
| Reference match | **leave alone** (adjacent mastering) |

## Explicit non-goals

- Replacing sidechain with a second ducking stack.
- Shipping cloud mix without consent.
- Treating MIDI `noteTransforms` or mastering reference-match as MX-11–13 done.
