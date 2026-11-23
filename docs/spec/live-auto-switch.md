# Live auto switching (LV-8) — written design

**Release:** 1.8.6  
**Companion report:** `planning/reports/LP-contract.md`  
**Downstream Id:** LP-auto-switch (`2250a11`)  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** draft `504014` P-switch-rules + `504015` P-switch-panel; queue-hold P-switch-*

## Goal

Ship **auto scene switching**: rules by active speaker (level/VAD), focused app/window, timers, and idle; a rules editor with priorities; **manual cut / Take always wins** until re-armed. Pure rule engine + Live panel. Never starts Go Live or any network by itself. Behind `liveStudio`.

## Already ships (reuse — do not rebuild)

| Piece | Paths / symbols |
|---|---|
| Live scenes / sources / Take | `src/shared/live/scene.ts`, `sceneEdit.ts`; `LiveWorkspace.tsx` |
| Mic / live audio tap | `live-audio-input` / `liveAudioCapture` — non-blocking; **never** wait on DAW RT |
| Shared VAD / analysis (where present) | Reuse existing analysis — **no second audio engine** |
| Commands / undo | Shared command registry; scene edits already undoable |

## Model

```
SwitchRule { id, priority, kind: speaker|window|timer|idle, params, targetSceneId, armed }
SwitchPlan.evaluate(rules, signals, now) -> { sceneId? } | null
ManualTake / manual cut -> disarms automation until re-arm
```

| Rule | Detail |
|---|---|
| Manual always wins | Operator Take overrides automation; conflicts/debounce documented in tests |
| No network | Evaluator never calls Go Live, never opens sockets |
| RT | Evaluation off the audio callback; video-only never starts audio service solely for switch |
| Additive | Optional `switchRules` project/live fields; unknown fields round-trip |
| Protected / decoy | Protected refuse fixtures; decoy no new channels |

## Out of scope

Studio Mode Preview–Program rewrite; ISO; noise monitor; colour parity; OBS websocket control; auto Go Live.

## Tests (downstream)

`test/live-auto-switch*.test.ts`: priority order, manual wins, timer/idle/speaker stubs, protected refuse, debounce. Typecheck + targeted tests.
