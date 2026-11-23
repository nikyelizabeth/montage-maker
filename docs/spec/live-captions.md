# Live captions (LV-3) — written design

**Release:** 1.8.6  
**Companion report:** `planning/reports/LP-contract.md`  
**Downstream Id:** LP-captions (`2250a10`)  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** draft `504012` P-captions-local + `504013` P-captions-output; queue-hold P-captions-*

## Goal

Ship **live captions**: real-time local speech-to-text with optional translation only after **explicit opt-in**; caption styles reuse shared **TextSpec** / brand kit; burned-in overlay and/or a platform caption track where already supported — **never** a second text engine, AI bus, or cloud account invent. Behind `liveStudio`.

## Already ships (reuse — do not rebuild)

| Piece | Paths / symbols |
|---|---|
| Live workspace + scene graph | `LiveWorkspace.tsx`; `src/shared/live/scene.ts` / compositor / filters / templates |
| Go Live (network only after click) | `BroadcastPanel.tsx`; `live:go-live*`; `liveCredentials.ts` (keys sealed — captions must never log/include keys) |
| Face / model opt-in pattern | `useFaceModel.ts` + `models.ts` hash-pinned download after opt-in — **same pattern** for STT weights |
| Online AI / sealed keys pattern | `cloud.ts` / Online AI settings (`optIn`, sealed keys, `allowsProtected()` hard refuse) |
| Shared text | TextSpec / brand kit / colour — graphics + captions share these |
| Flag | `devLiveStudioFlag` / `liveStudio`; dark in packaged builds |

## Model

```
CaptionSession { optedIn, modelId?, language, muted, hidden }
CaptionCue { tStartMs, tEndMs, text, styleRef? }
CaptionStyle → TextSpec fields (additive live overlay presets)
```

| Rule | Detail |
|---|---|
| Opt-in | No network call and no model download until the person opts in; `models:download` only after opt-in (not at import); missing model = honest unavailable |
| Models | Hash-pinned `models.ts` row (`stt` / `stt-runtime` or successor); unpinned refused |
| Local first | Default path is local STT; cloud **text** refine only through existing `CloudClient` with `allowsProtected()` refusing first; **no audio upload** |
| Manual mute/hide | Always wins over automation |
| Protected | Protected sources **refuse** captions — do **not** grow a second transcript/cache store |
| Cue persistence | Cue text is **not** a project field; optional style/session prefs only (additive) |
| Stop | Live Stop / program stop / Go Live stop clears overlays; new `live:*` stay off `DECOY_PASS` |
| Stream keys / ingest URLs | Never enter cues, logs, cloud digests, or project files |

## Out of scope

OBS/libobs; GPL/AGPL STT; purchases; putting caption IPC into `exposed-commands.json`; auto Go Live; Studio Mode / ISO.

## Tests (downstream)

`test/live-captions*.test.ts`: opt-in refuse, offline local path, style round-trip, protected refuse, Stop clears overlay. Typecheck + targeted tests; full suite before stage end if last A feature.
