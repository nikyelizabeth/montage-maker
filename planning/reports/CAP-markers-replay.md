# CAP-markers-replay report
Agent: Claude
Result: partial (engine + IPC + help done and tested; no panel UI, no real-device run)

## Reuse map (checkpoint 1)
- Markers: the shared `Marker` model, limits and cleaners from `src/shared/montage/markers.ts` (`cleanMarkerText`, `newMarkerId`, `cleanMarkers`, `MAX_MARKERS`, palette). No second marker type.
- Writer: `CaptureStore.begin` / `CaptureWriter` (path-B, MMCAP1, AES-256-GCM before disk). Save-last writes a NEW capture through it. Ring files reuse the same record framing (len + body + crc32) and `crypto.encryptBuffer/decryptBuffer`.
- P-replay-ring / P-replay-save acceptance (bounded RAM/disk, wraparound within one segment, no plaintext, kill/lock safe, save keeps output): satisfied here by `CaptureRing`; Live adapters must read this buffer, not add one. Manager note: `P-replay-ring-waiting.md` / `P-replay-save-waiting.md` stay in queue-hold; their Depends should now name CAP-markers-replay (not re-queued here).

## Changes
- New `src/shared/captureReplay.ts` (pure: marker add, ring trim plan, limits), `src/main/captureRing.ts` (encrypted rolling buffer, preview, saveLast).
- `captureStore.ts`: `saveMarkers/loadMarkers` (sealed on protected profiles), `captureDir`, `currentProtection`, `purgeRings`.
- `captureController.ts`: recorded-time clock (pauses excluded), `addMarker`, `setReplay`, `previewReplay`, `saveReplay`; ring failure never stops the recording.
- `captureIpc.ts` + preload: `capture:marker`, `capture:replay-config/preview/save` (save needs userInitiated).
- Help: `docs/help/capture/markers.md`, `save-last.md` (honest: no UI control yet). `docs/MAP.md` regenerated.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/capture-markers-replay.test.ts`: 9 pass, 0 fail (wraparound held 30..36 s, init survives, protected ring/markers contain no plaintext, save keeps recording running, cancel removes only the partial capture).
- Existing capture-record-core/controller/ipc: 19 pass.
- `npm run typecheck`: clean. `npm run build`: ok. `lint:boundaries`: no new warnings from these files.
- Full suite: 1 failure, unrelated and pre-existing: `test/checkRegistry.test.ts` "untagged check files: doc-workspace-open-recover.mjs" (a planning/app/checks file I did not touch).

## Not done
- Marker hotkey/button, Save-last control, budget display and preview dialog in `CaptureRecordPanel.tsx`, plus harness screenshots (UI follow-up).
- Real-device evidence deferred (owner not present); null-device only.
- Wiring `purgeRings()` at startup.
- Manager rule: no queue file created (UI follow-up listed here; task is not marked complete for UI).
