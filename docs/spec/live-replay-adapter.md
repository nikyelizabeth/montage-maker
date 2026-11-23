# Live instant-replay adapter (SF-21) — written design

**Release:** 1.8.6  
**Companion report:** `planning/reports/LP-contract.md`  
**Downstream Id:** LP-replay (`2250a15`)  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** Live-facing acceptance of draft `504009`/`504010` P-replay-ring/save only — **Capture-facing ring/save already shipped** (CAP-markers-replay)

## Goal

Ship **instant replay** as a **thin Live adapter** on the **same** `CaptureController` instance Live program record already uses. Preview/save go through `setReplay` / `previewReplay` / `saveReplay` only. **Never** `new CaptureRing`, never open `ring/*.mmring` directly, never return decrypted chunk bytes over IPC. Behind `liveStudio`.

## Already ships (reuse — do not rebuild)

| Piece | Paths / symbols |
|---|---|
| CaptureRing | `src/main/captureRing.ts` — header: *ONE shared buffer; Live replay adapters read it, they do not make a second*; `saveLast`, encrypted MMRNG1 segments |
| Pure ring maths | `src/shared/captureReplay.ts` — `trimRing`, `clampReplaySeconds`, marker helpers |
| Controller | `captureController.ts` — `setReplay`, `previewReplay`, `saveReplay`; ring failure never stops recording |
| IPC | `capture:replay-config` / `preview` / `save` (save needs `userInitiated`) |
| Tests / report | `test/capture-markers-replay.test.ts` (9 pass per CAP report); `planning/reports/CAP-markers-replay.md` Result: **partial** (engine+IPC; Capture panel UI follow-up separate) |
| Live program record | `liveRecord.ts` — second entry over shared `CaptureController` (not a second pipeline) |

## Model (senior-engineer amend — call path)

```
// ONLY these CaptureController methods (same instance as startLiveProgram):
setReplay(seconds | null, maxBytes?) -> ReplayStatus
previewReplay() -> { seconds, chunks, bytes } | null   // counts only — NOT decrypted RingClip
saveReplay(signal?) -> CaptureJournal | null           // userInitiated at IPC; pads call the same
```

| Rule | Detail |
|---|---|
| No second ring | Forbidden — only the ring `CaptureController.makeRing` builds while a person-started recording is running |
| Absent writer | If no active recording/writer: honest **unavailable** — do not invent another buffer |
| IPC surface | Never ship decrypted chunk/init bytes to the renderer; preview = budgets/counts; save writes a NEW capture via the store |
| Budgets | Match CAP `keepSeconds` / `maxBytes` / segment limits |
| Protected | AES-256-GCM before disk; locked profile refuses buffer; kill/lock no plaintext |
| Stop | Live Stop clears Live preview only; does not delete the Capture recording |
| Decoy | New `live:*` channels stay off `DECOY_PASS`; nothing in `exposed-commands.json` |
| Additive | Optional Live UI prefs only |

## Out of scope

Re-implementing CaptureRing; CaptureRecordPanel marker/save-last chrome (CAP UI follow-up); Studio Mode ISO buffers.

## Tests (downstream)

`test/live-replay*.test.ts` (+ existing capture-markers-replay / captureRing if touched): wraparound within one segment, save-last keeps output+recipe, kill/lock no plaintext, Live Stop clears preview.
