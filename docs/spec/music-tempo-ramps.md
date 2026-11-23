# Music tempo ramps (MS-11 remainder) — written design

**Release:** 1.8.7  
**Companion report:** `planning/reports/MX-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** MX-tempo-ramps (`2300a15`)  
**Folded:** draft `508040`; queue-hold `5100e`

## Goal

Complete **tempo ramps**: editor UI + audio/MIDI follow on the **existing** `TempoEvent.ramp` math. Never invent a second tempo integrator.

## Already ships (partial)

| Piece | Paths / symbols |
|---|---|
| Ramp flag + math | `src/shared/music/timebase.ts` `TempoEvent { tick, bpm, ramp?: boolean }`; `TempoMap` segment build (`ramp && next.bpm !== e.bpm` → linear bpm over ticks; log-time samples) |
| Validation | Last event cannot ramp; tests in `test/timebase.test.ts` |
| Graph follow (partial) | `graphTempo.ts` + `test/graphTempo.test.ts` (ramp → 1/16 step segs for native graph) |
| Transport / arrangement | Read `tempoMap` for counters / locate — **no dedicated ramp editor** |

## Gaps this cut fills

1. Tempo-track / inspector UI to create/edit/clear `ramp` between events.
2. Prove audio + MIDI scheduling follow ramp segments (live + offline) within stated sample tolerances.
3. Help/tutorial via MX-help-tutorials after behaviour ships.

## Model

```
setTempoEvent({ tick, bpm, ramp }) -> TempoEvent[]   // existing model ops / commands
TempoMap.ticksToSamples* already evaluates ramps
followRamp(schedule) uses same TempoMap — no parallel integrator
```

| Rule | Detail |
|---|---|
| Single integrator | `TempoMap` only; native `TempoSeg` derived from it via `graphTempoMap` |
| Tolerance | Quote sample tolerance as the emitted `graphTempoMap` step (`MAX_GRAPH_TEMPO_SEGS` coarsening) — live and offline both use `TempoMap` / `graphTempoMap`. Do **not** smooth ramp zipper with another clock |
| RT | Tempo map immutable with graph; audio thread **reads only** |
| UI | Ramp toggle + bpm endpoints; refuse last-event ramp (already validated) |
| Beat mapping Labs | Adjacent — do not subsume Labs beat-mapping into this cut |
| Flag | `musicStudio`; no new exposed-commands |

## Persistence

- Stay on `MUSIC_VERSION` **1**. Field already optional (`ramp?: boolean`); no format bump for the flag itself.
- Any new editor prefs = additive optional siblings only.

## Modules

| Module | Verdict |
|---|---|
| `timebase.ts` / `graphTempo.ts` | **reuse** — fix only if follow gap found |
| Tempo-ramp editor ops | **extend** shared music commands |
| Tempo-track ramp UI | **new/extend** (lane A) |
| Second tempo engine | **forbidden** |

## Explicit non-goals

- Replacing beat-mapping Labs.
- AE-2 Adaptive Audio Scheduling (90-DEFERRED).
- Rubber Band GPL / proprietary elastic engines (Signalsmith Stretch already elsewhere where licensed).
