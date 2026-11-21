# CAP-record-ui (partial)
Agent: Claude
Result: partial

## Done (commit bdd476e07)
- cp1 (partial): `src/main/captureIpc.ts` — typed handlers capture:state/start/chunk/pause/resume/stop/recoverable. Flag-gated (`devCaptureFlag`: unpackaged + MM_TEST_HOOKS + MM_FLAG_CAPTURE=1), start needs `userInitiated === true` and a brokered source, chunk payloads validated (bytes only, 1..8 MiB), interrupted captures are listed and never deleted. Registered in `src/main/index.ts` through the guarded `handle` (locked/decoy rules apply).
- Tests: `node --import ./test/ts-hooks.mjs --test test/capture-record-ipc.test.ts` -> 5 pass, 0 fail. `npm run typecheck` clean.

## Not done
- Real Chromium display-media source broker: `brokerSource` is a stub returning null, so nothing can record yet (honest: feature is dark and inert).
- No preload exposure yet (no renderer consumer).
- cp2 Library destination + recovery prompt; cp3 indicator/Stop UI, help page, harness shots, full npm test + build (not run this session).

## Codex decision
Kept handlers in an Electron-free module so the null-device test needs no Electron; the real broker is the only Electron-specific piece left.
