# AI songwriting helpers + practice mode — written design

**Release:** 1.8.10  
**Companion report:** `planning/reports/AI-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** drafts `520024` (MS-4) + `520025` (MS-10); holds `5218` / `5219` / `2450a13`  
**Owner task:** AI-songwriting (`2450a13`)

## Goal

**Songwriting helpers + practice mode** (MS-4 + MS-10 merged): key/tempo-aware editable MIDI suggestions (chord / melody / bass / drum) with preview/undo; practice surface with pitch-preserving slowdown, loops, optional stem mute, editable pitch/chord display. Reuses stretch / loop — **never** a second clock.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Stretch DSP | `src/shared/music/stretchDsp.ts` `runStretch`, `MIRAGE_BACKEND`, `registerStretchBackend` |
| Clip stretch / warp | `clipStretch.ts` / `clipStretchCore.ts`; renderer `ClipStretchControls` |
| Loop regions | existing `LoopRegion` / arrangement loop (do not fork) |
| Key / chords / tempo | existing music analysis detectors (patent-safe forms per PATENT-CHECKLIST §E) |
| Model manager | `ModelManager` / `MODELS` — local invoke only if licence-clean + hash-pinned |
| Ops path | AI-project-actions for any project mutation |

## Model

```
suggestSongParts(analysis, goals) -> editable MidiSuggestion[]   // never irreversible audio burn
practiceSession = { rate, loop, stemMutes, display }
applySuggestion(s) -> undoable ops
```

| Capability | Behaviour |
|---|---|
| Songwriting | Editable MIDI/data suggestions; user applies; one undo |
| Practice slowdown | Uses existing stretch; pitch-preserving via current backend |
| Loops | Via `LoopRegion`; no second transport |
| Record | Explicit Start; visible indicator; one-click Stop; OWNER-PRESENT for real-mic claims |
| Models | Local hash-pinned permissive licences only; unclean → DEFERRED row, UI stays heuristic |

## Binding security (senior-engineer amend)

- Routing: songwriting + practice task ids are **`localOnly: true`** (no cloud route).
- Apply mutations via AI-project-actions with source **`assistant`** (or explicit user Apply on an existing op); no second planner.
- No GPL/AGPL weights/runtimes; no purchases; opt-in download only. **Negative test:** no new `MODELS` id and no Rubber Band import unless a permissive DEPENDENCIES row exists — until then suggestions stay heuristic.
- Protected sealed; no cloud upload of protected media.
- RT audio thread never waits on IPC/disk/locks for analysis or model I/O; practice record uses existing Start/Stop only.
- Video-only projects never start the audio service solely for this feature.
- No new `songwriting:*` IPC; decoy rides existing deny paths; commands held AI category; nothing new in `exposed-commands.json`.
- `MUSIC_VERSION` stays 1; additive fields only.

## Persistence

Additive optional songwriting/practice prefs and suggestion drafts only. Applied MIDI is normal project data.

## Modules

| Module | Verdict |
|---|---|
| `stretchDsp` / loop / analysis | **reuse** |
| `src/shared/music/**` songwriting/practice helpers | **new** additive |
| `Songwriting*` / `Practice*` UI | **new** (disjoint from morph/continuity) |
| `commands.ts` | **register** (held) |
| Unclean weights | **DEFERRED-FEATURES** row |

## Explicit non-goals

- Polyphonic note-level pitch editing (patent-gated).
- Rubber Band / GPL stretch backends.
- Recording-engine redesign or hardware setting changes.
- Claiming AE stem-separation product as this Id (optional mute of existing stems only).
