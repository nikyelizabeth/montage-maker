# Music expression maps — written design

**Release:** 1.8.7  
**Companion report:** `planning/reports/MX-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** MX-expression-maps (`2300a14`)  
**Folded:** new acceptance from RELEASE-MAP / owner DAW extras (no dedicated 508xxx draft Id)

## Goal

Ship **expression maps**: articulations, keyswitches, and output MIDI/CC mapping applied on the instrument-host path so a single MIDI track can drive library articulations without a second MIDI engine.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Instrument host tracks | `INSTRUMENT_HOST_TRACK_TYPES`; instrument prepare / score path |
| PolySynth presets | `instrumentPresets.ts` |
| MIDI data model | `midi.ts` notes/CC; SMF import/export |
| Controllers | Existing MIDI controller / learn paths (extend carefully) |

## Missing (src product symbols ≈ 0)

No `ExpressionMap` product module / articulation editor.

## Model

```
ExpressionMap = { id, articulations[] }
Articulation  = { name, keyswitch?, outputNotes?, cc[] , group? }
resolveExpression(noteEvent, map, activeArt) -> MidiOutEvents   // control / test / export ONLY
// callback: read ExpressionSnapshot; emit via existing MidiQueue — never call resolveExpression on RT
```

| Rule | Detail |
|---|---|
| Apply path | Instrument-host / MIDI out only; **playback transform** — never bake into clip notes or rewrite protected media |
| Caps | Hard caps on keyswitch extras / output notes per event |
| RT | Pure resolve never on the callback; immutable POD snapshot; no alloc/lock/wait/mailbox |
| Undo | Map edits + articulation changes = `MusicCommand`s through existing undo |
| Flag | `musicStudio`; no new exposed-commands / preload APIs |
| Decoy | Fail closed; no new channels |
| ARA | **Not** this task — ARA2 stays 90-DEFERRED. Expression maps are MIDI/CC on the instrument host, **not** ARA. A VST that advertises ARA stays an ordinary sandboxed slot — do not bind `ARAFactory` |

## Persistence

- Stay on `MUSIC_VERSION` **1**. Optional expression-map assets + track ref siblings (not inside `instrument`). Absent = today. Unknown articulations survive; unreadable blob kept+bypassed.
- Protected projects never plaintext.

## Modules

| Module | Verdict |
|---|---|
| `src/shared/music/expressionMaps*.ts` | **new** pure model + resolve |
| Instrument-host apply | **extend only as needed** |
| Expression-map editor UI | **new** (lane A) |
| Notation / guitar tabs | **defer** (separate screen) |

## Explicit non-goals

- Committing vendor articulation SDKs.
- Full notation view.
- Microtonal / Scala remapping (90-DEFERRED).
