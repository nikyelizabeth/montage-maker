# Audio quantize (MX-14) — written design

**Release:** 1.8.5  
**Companion report:** `planning/reports/AU-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** proposed `5020-MX14-quantize` / draft `500019`

## Goal

**Audio quantize** (beat-detective style): detect transients on audio clips, slice/align them to the project beat grid or a reference groove, with preview and undo. This is **not** MIDI note quantize.

## Adjacent shipped (do not treat as MX-14)

| Piece | Why adjacent |
|---|---|
| `src/shared/music/noteTransforms.ts` (`quantizeNotes`, `transformNotes`) + `NoteTransformPanel` | **MIDI** notes only (DAW-D6b) |
| Edit-grid `snap` / `timebase` quantize | Cursor/edit snapping, not audio slice align |
| `cutToBeat` | Video montage joins — different problem |

## Model

```
detectTransients(audioRef, options) -> TransientMarks   // off RT thread
planAudioQuantize(marks, gridOrGroove, strength) -> SliceAlignPlan
applyAudioQuantize(plan) -> undoable clip/slice edits
```

| Rule | Detail |
|---|---|
| Grid source | Project tempo map / markers — reuse existing timebase; never a second tempo engine |
| Analysis | Prefer existing `AnalysisData.onsets` from `key-chords-tempo` (`musicDetect`) before inventing a new analyser. Any new id still uses `analysis-caches` + `analysisCacheKey`. **No** new native analysis job named by this contract. `transients.ts` `sourceCache` is an in-memory snap overlay — **do not** persist quantize marks there |
| Protected | Private sink only; clear on lock; never `snapshotShared` plaintext |
| RT | Detection and apply planning never block the audio callback |
| Strength | 0–100% pull toward grid; preview before commit |
| Undo | One undoable command for apply; partial clip selection supported |

## Persistence

- Optional additive fields for saved groove templates / last strength prefs.
- Slice results are ordinary arrangement clips/regions — no proprietary container required for v1.

## Modules

| Module | Verdict |
|---|---|
| `noteTransforms` / NoteTransformPanel | **must-not-touch** (shipped MIDI) |
| `src/shared/music/audioQuantize*.ts` | **new** pure detect/plan |
| Native analysis | **only if** AU-contract / implementation needs; reuse shared cache — prefer TS/WASM or existing offline analyse jobs before new RT DSP |
| Arrangement UI panel | **new** under music components (lane A Owns) |

## Explicit non-goals

- Renaming or wrapping MIDI quantize as “audio quantize”.
- Shipping without undo/preview.
- GPL beat-slicing libraries; patent-safe form only (see PATENT-CHECKLIST §B.5 elastic/beat slicing — attorney before public; private OK with own code).
