# Music instrument / FX racks — written design

**Release:** 1.8.7  
**Companion report:** `planning/reports/MX-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** MX-racks (`2300a11`)  
**Folded:** drafts `508007–508008` + rack half of `508010`; queue-hold `5088–5089`

## Goal

Ship a first **instrument / FX rack** model and runtime: layered devices, key/velocity splits, macros, and voice caps — extending Music Studio + existing `SourceHost` / insert chains. Never invent a second plugin host or audio engine.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Track inserts | Per-track insert slots via `audioInserts` + native graph |
| VST3 instrument / effect host | Out-of-process / sandboxed plugin path (`pluginScanner`, `audioPluginSlots`, Plugin Browser) |
| PolySynth + presets | `instrumentPresets.ts` `INSTRUMENT_PRESETS`; native `PolySynth.h` |
| Sampler / drum tracks | Existing host track types (`INSTRUMENT_HOST_TRACK_TYPES`) |

## Missing (src product symbols ≈ 0)

No `InstrumentRack` / rack-layer project model; no keyed split layers UI; macros not a first-class rack surface.

## Model

```
RackDevice = { id, layers[], macros[], voiceCap }   // control-plane / project data
RackLayer  = { deviceRef, keyRange?, velocityRange?, bypass }
compileRackSnapshot(rack) -> RackSnapshot            // control / test / export threads ONLY
// audio callback: read RackSnapshot (POD); write existing MidiQueue / graph slots — never call applyRack/compile
```

| Rule | Detail |
|---|---|
| Host | Reuse SourceHost / insert chain; **plugins stay out-of-process / sandboxed** |
| `deviceRef` | An existing `pluginSlots` entry (scan-cache uid + `loadDecision`) — **never** a filesystem path, never a new host exe, never in-process, never the scanner’s unsandboxed “trusted” launch |
| ARA-advertising VST | Still an ordinary slot — do **not** bind `ARAFactory` or transfer audio |
| Macros | Fold on the **control plane** like EP-2 `applyModulation` (audio thread gains no new work / no mailbox round trip). **Do not** reuse mixer section `macros` / `setMacros` keys |
| Hardware inserts | Stay device I/O in the audio service (not a plugin host path) |
| RT | Compile off the audio thread; callback reads one POD snapshot; no malloc/lock/files/plugin mailbox; hard voice caps; overflow = today’s pass-through notice (`MAX_HOSTED_SLOTS` = 4 per chain) |
| Undo | Rack edits = `MusicCommand`s through existing undo — not a side store |
| Flag | `musicStudio` only; nothing new in `exposed-commands.json` |
| Decoy | Fail closed on existing usable/deny paths; no new decoy channels |

## Persistence

- Stay on `MUSIC_VERSION` **1**. Optional sibling key `track.rack` only — **not** inside `instrument` (`MUSIC_CAPS.instrumentBytes` is 8192; a bad blob fails the whole section).
- Absent = today’s behaviour. Unreadable optional blob kept and bypassed (modulator pattern), not `bad()` for the section. Commands `return no(...)` and spread the existing track.
- Documents store ids, never plaintext preset/IR/plugin blobs.

## Modules

| Module | Verdict |
|---|---|
| `src/shared/music/` pure rack model | **new** |
| Native SourceHost wiring | **extend only as needed** |
| Music rack UI | **new** (lane A Owns — disjoint from launcher/expression) |
| Plugin sandbox / scanner | **reuse** — never weaken |

## Explicit non-goals

- In-process plugin loading.
- ARA2 / notation / wavetable synths (90-DEFERRED).
- Second tempo or session clock.
- Committing VST/ARA SDK trees into the repo.
