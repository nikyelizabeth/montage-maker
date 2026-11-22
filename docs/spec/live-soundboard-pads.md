# Live soundboard + macro pads + smart lights — written design

**Release:** 1.8.6  
**Companion report:** `planning/reports/LP-contract.md`  
**Downstream Id:** LP-soundboard-pads (`2250a13`)  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** draft `504017` P-soundboard + `504018` P-macro-pads + RELEASE-MAP smart creator lights (no prior P-* Id)

## Goal

Ship **soundboard + Stream Deck/macro pads + smart creator lights** as one feature Id (slim pack ≤8): pads for jingles/SFX (licence-clean or user files); optional music bed with auto-duck under voice (**reuse MX sidechain** — never a second duck stack); scenes/mute/markers/replay/soundboard via generic hotkeys + documented MIDI/HID; vendor Stream Deck SDK **only** if redistribution review allows — else keep hotkey/MIDI fallback; smart lights as **opt-in local** adapter (no purchase, no cloud account invent). Behind `liveStudio`.

## Already ships (reuse — do not rebuild)

| Piece | Paths / symbols |
|---|---|
| Command registry / MIDI-learn | `src/shared/commands.ts`; existing MIDI-learn (DAW) — Live pads call **same** commands |
| Sidechain duck | `keyRouting.ts` / mixer sidechain — soundboard duck under voice reuses this |
| Capture markers / CaptureRing | Markers + `CaptureRing.saveLast` — pad hooks may fire the **same** commands; no second ring |
| Go Live / Live Stop | Existing indicators; pads must not bypass user-initiated Go Live |

## Model

```
SoundboardPad { id, mediaRef | commandId, gain, duckUnderVoice? }
MacroPadMap { deviceKind: hotkey|midi|hid|streamDeck?, bindings[] }
LightCue { id, localAdapterId?, colour?, intensity? }  // opt-in; no hardware setting changes
```

| Rule | Detail |
|---|---|
| Imports | Media/pad maps cannot execute code |
| RT | Audio thread never waits on IPC/disk/lights; video-only never starts audio for lights-only |
| Hardware | Never change device/firmware settings; real Stream Deck / lights only with `planning/OWNER-PRESENT` dated today (else untested) |
| Lights network | Light payloads carry **no** broadcast profile or stream key; loopback or user-LAN only; hidden profile refuses |
| Licence block | Keep interface; hide vendor path; DEFERRED-FEATURES + 90-DEFERRED 1.8.6b split |
| Decoy / exposed-commands | New `live:*` stay off `DECOY_PASS`; nothing in `exposed-commands.json` |
| Additive | Optional pad maps / light cues in Live prefs |
| No ingest callers | Pads/auto-switch/captions/guests/lights must **not** call `liveCredentials.get` or open the Go Live ingest path |

## Out of scope

Paid light cloud bridges; purchasing SDKs; OBS websocket; changing Scarlett/driver settings.

## Tests (downstream)

`test/live-soundboard*.test.ts`, `live-macro-pads*.test.ts`, `live-lights*.test.ts` as needed: five synthetic pad commands, debounce/disconnect, duck reuse, licence-hide path. Real devices via `planning/hw.ps1` + OWNER-PRESENT only.
