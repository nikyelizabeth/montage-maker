# CAP-game report
Agent: Claude
Result: done (real-device evidence deferred, owner not present)

## What
- Adapter decision (cp1): OS capture APIs only, Windows Graphics Capture first, DXGI desktop duplication fallback; no injection, hooks, overlay, driver, anti-cheat/DRM workaround, libobs/GPL. Both are Windows SDK APIs, no new bindings, so no DEPENDENCIES change. Recorded in the header of `src/shared/captureGame.ts`.
- Thin source + stub (cp2): `src/shared/captureGame.ts` (probe -> `CaptureSource` kind `game`, honest unsupported notice, macOS/Linux labelled unverified, stub probes for CI). `CaptureSourceKind` gains `'game'`. Sessions reuse CAP-record-core (user start, revoke/disconnect pause, stop keeps data).
- Help (cp3): `docs/help/capture/game-capture.md`.
- Not done: the real WGC/duplication native binding (needs a real-title run, owner-present); only the pure adapter and stub exist.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/capture-game.test.ts`: 3 pass, 0 fail.
- `npm run typecheck`: clean.
- `npm run docs:map`: regenerated MAP.md (check was stale).
- Full `npm test` and `npm run build` NOT run this session.

## Notes
- No in-app screenshots (no UI added; owner not present).
- Tree had hundreds of unrelated dirty paths; only my files were committed. `test/monitorDeviceSoak.test.ts` is untracked and not mine.
- Follow-up: native WGC binding + owner-present real-title evidence, plus full npm test/build before the last commit.
