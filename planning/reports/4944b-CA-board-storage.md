# 4944b-CA-board-storage
Agent: Claude
Result: done

## What / why
Boards persist in a profile-local store, outside the project format (no G-MIGRATE trigger). New `src/main/boardStorage.ts`, `test/boardStorage.test.ts`.

## Checkpoint 1 — reused helpers
`writeAtomic` (src/main/atomic.ts, flushed temp + rename), `encryptBuffer`/`decryptBuffer` (src/main/crypto.ts), `CacheCrypto` (pluginScanner.ts); pattern from `trackPresetStore.ts`.

## Checkpoint 2 — behaviour
- `<profile>/boards/<id>.board.(json|enc)` + `.prev` kept on every save; damaged current falls back to previous.
- Thumbnails: content-addressed sealed files, always sealed. Index: `index.enc`, always sealed.
- Protected board/thumbnail/index without the key: refused, nothing written. Newer format refused, file untouched. Ids/refs validated names.

## Tests (actual output)
- `boardModel.test.ts` + `boardStorage.test.ts`: 15 pass, 0 fail.
- `npm run typecheck`: clean. Full `npm test`: tests 6487, pass 6476, fail 0, skipped 11. `npm run build`: built.
- `npm run docs:map` regenerated MAP.

## Not done / follow-ups
No IPC or editor wiring (4945/4946 consume it). No CHECKLIST row existed for 4944, so none updated. No harness/UI change.
