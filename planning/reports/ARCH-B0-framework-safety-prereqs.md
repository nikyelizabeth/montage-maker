# ARCH-B0-framework-safety-prereqs
Agent: Claude
Result: partial

## Done
1. Shortcut snapshot: `test/shortcutSnapshot.test.ts` + `test/fixtures/shortcut-snapshot.json` (every command id -> shortcut, extra keys, scope, local flag, menu path). Passes.
2. Settings shapes: `test/fixtures/settings-shapes/settings-1.6.{6,7,8}.json` + `test/settingsShapes.test.ts`. The fixtures are representative reconstructions (not byte copies of files written by those versions). The test reads them through the shared normalizers `loadSettings` uses. 3 tests pass.
3. localStorage/sessionStorage key catalogue (26 keys) added to `docs/ARCHITECTURE-UI.md`.
4. `store/playerActions.ts` no longer imports `components/Thumb`: new `store/thumbRefreshBus.ts` (Thumb registers `refreshThumb` on it). Allowlist entry removed (shrinks by 1).

## Evidence
- `node --import ./test/ts-hooks.mjs --test test/shortcutSnapshot.test.ts test/settingsShapes.test.ts`: 4 pass, 0 fail.
- `npm run typecheck`: clean. `npm run build`: built.
- Full suite (dot reporter): 1 failure, `repository UI layer allowlist is current`, caused only by the untracked empty stub `src/renderer/src/thumbRefreshBus.ts` (see Manager: delete). All other tests pass.
- `npm run lint:boundaries`: only FAIL is that same stub.

## Not done / deviations
- `loadSettings` end-to-end load of the fixtures: `src/main/settings.ts` cannot be imported by the test runner (`limits.ts`, `images.ts` use TS parameter properties, rejected in strip-only mode). I tried a one-line change to `limits.ts`, hit the next file, and reverted it (outside Owns). Follow-up: `planning/queue/3511zz1-ARCH-B0b-settings-loader-test.md`.
- `qa:ui pr` not run (13+ min matrix; no visible behaviour changed). Note for the B0b task.

## Manager: delete
- `src/renderer/src/thumbRefreshBus.ts` (empty `export {}` stub, a mis-placed first attempt; the real file is `src/renderer/src/store/thumbRefreshBus.ts`). It is untracked and not committed. Until it is removed, `lint:boundaries` and `architectureScaffolding.test.ts` fail locally.
