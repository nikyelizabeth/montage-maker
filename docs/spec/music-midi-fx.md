# Music MIDI FX rack — written design

**Release:** 1.8.7  
**Companion report:** `planning/reports/MX-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** MX-midi-fx (`2300a12`)  
**Folded:** draft `508009`; queue-hold `5090`

## Goal

Ship a **MIDI FX** device chain on instrument/MIDI tracks: note echo, chord generator, randomizer, velocity curve, note length — chaining with the existing note-repeat / arp path. Pure deterministic transforms where possible; seeded random for randomizer.

## Already ships (reuse — extend, do not replace)

| Piece | Paths / symbols |
|---|---|
| Note-repeat / 16 levels | `src/shared/music/noteRepeat.ts` (`NoteRepeatSettings`, `planNoteRepeatHits`, `NoteRepeatScheduler`, `noteRepeatSetPayload`) |
| Labs command | `labs.noteRepeat` in `commands.ts` (already listed in `exposed-commands.json` — **do not add new ids**) |
| Piano-roll transforms | `noteTransforms.ts` (`quantize` / `humanize` / `swing` / `groove` + `GROOVE_TEMPLATES`) |
| Native note-repeat path | `test/native/noteRepeatNative.test.ts`; IPC `audio:noteRepeat:set` |

## Missing

No `midiFx` rack / device list beyond note-repeat; no chord/echo/randomizer product modules.

## Model

```
MidiFxDevice = noteEcho | chordGen | randomizer | velocityCurve | noteLength | noteRepeat(ref)
MidiFxChain  = ordered devices on a track
planMidiFx(notes|liveEvents, chain, tempo) -> NoteEvent[]   // control / test / export ONLY
// callback: read POD MidiFxSnapshot (randomizer state inside snapshot); write MidiQueue — never call planMidiFx
```

| Rule | Detail |
|---|---|
| Live path | Pure planners **never** run on the audio callback. Mirror note-repeat’s wait-free cell pattern (`mmrepeat::Cell`: one read, keep previous on torn seq). Emit path = `noteRepeatEmitPath` (engine XOR host-timer XOR passthrough) — one path only |
| Caps | Hard caps on chord notes, echo tails, and extras so chord × echo × note-repeat cannot overrun the block |
| Offline / export | Same pure planner + same semantics as live for deterministic fixtures |
| Groove / quantize | Stay on piano-roll `noteTransforms` — MIDI FX does not absorb them |
| Seeded random | Same Mulberry32 style as humanize; seed + RNG state live in the snapshot |
| Flag / decoy | `musicStudio`; no new exposed-commands / preload APIs; decoy unchanged |

## Persistence

- Stay on `MUSIC_VERSION` **1**. Optional sibling `track.midiFx` (not inside `instrument`). Absent = today. Unknown device kinds round-trip and bypass like `insertUnavailable`.
- MIDI FX are **playback transforms** — do not bake into clip notes or protected media.
- Note-repeat settings remain the existing shape; chain may **reference** or wrap them — never fork a second arp.

## Modules

| Module | Verdict |
|---|---|
| `noteRepeat.ts` | **reuse / extend hooks only** |
| `src/shared/music/midiFx*.ts` | **new** pure devices + chain planner |
| Native MIDI FX path | **only if needed** for live emit |
| MIDI FX strip/panel UI | **new** (lane A) |

## Explicit non-goals

- Replacing piano-roll groove templates.
- Audio groove extraction (90-DEFERRED).
- Harmonizer / pitch MIDI-to-audio (90-DEFERRED).
- Microtonal / Scala (90-DEFERRED).
