# Music clip launcher (session grid) — written design

**Release:** 1.8.7  
**Companion report:** `planning/reports/MX-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** MX-clip-launcher (`2300a13`)  
**Folded:** drafts `508024–508025` + `508028` (model/schedule/ui); record/arrangement (`508026–508027`) → **90-DEFERRED**

## Goal

First useful **session clip launcher**: scene/slot grid, quantized launch, and follow-actions — scheduled on the **existing** music timebase / transport. No second launcher clock. Record-to-arrangement and deep follow-action polish wait for 1.8.7b.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Transport / tempo | `timebase.ts` `TempoMap`; Music `TransportBar`; arrangement playhead |
| MIDI / audio clips on arrangement | Existing music model clips / tracks |
| Sync / locate | `locateAfterTempoChange`, graph tempo segs |

## Missing (src product symbols ≈ 0)

No `ClipLauncher` / session grid / scene-slot model in `src/`.

## Model

```
LauncherGrid = scenes[] × trackSlots[]
Slot         = { clipRef | empty, followAction? }
LaunchQuant  = bar | beat | fraction (project grid)
scheduleLaunch(nowTick, quant, slot) -> LaunchEvent   // pure — control / test / export ONLY
// callback: read LauncherSnapshot (armed MIDI/audio payloads, not paths); follow advances an index already in the snapshot
```

| Rule | Detail |
|---|---|
| Clock | Project `TempoMap` ticks **including ramps** — never a private BPM clock |
| Quantize | Launch edges land on `TempoMap` grid ticks; deterministic fixtures |
| Follow | First-slice follow-actions only (next scene / stop / continue); depth → 1.8.7b; follow only advances an index already in the snapshot |
| Record / arrange | **Deferred** — this slice does **not** write arrangement clips; do not fake capture UI |
| Export | Same pure schedule through the **existing** offline graph — no second renderer, no live capture. If export slips, help must say session playback is not in the arrangement file |
| RT | Scheduling prep off RT; callback reads immutable snapshot (armed data, not paths to open) |
| Flag | `musicStudio`; nothing new in `exposed-commands.json` / preload APIs |
| Patent | PATENT-CHECKLIST §B.4 session-view clip launching + follow — attorney before **public**; private OK with original code; neutral UI names (no Ableton trademarks) |

## Persistence

- Stay on `MUSIC_VERSION` **1**. Optional sibling section `launcher` on the music project. Absent = today.
- `clipRef` is an existing clip id; dangling id = silence. No proprietary container for v1.

## Modules

| Module | Verdict |
|---|---|
| `src/shared/music/clipLauncher*.ts` | **new** pure model + schedule |
| Native session hooks | **only as needed** on existing timebase |
| Clip-launcher view UI | **new** (lane A Owns — disjoint from racks/expression) |
| Arrangement record polish | **defer** |

## Explicit non-goals

- Ableton Link / GPL sync libraries.
- Fake record/arrangement buttons that do nothing.
- Exiting `musicStudio` dark flag.
