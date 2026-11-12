# ARCH-B0b-settings-loader-test
Agent: Claude
Result: partial

## What / why
`loadSettings` could not be imported by the unit runner. Two blockers, both fixed without behaviour change:
- `src/main/limits.ts` (`Semaphore`) and `src/main/images.ts` (image worker pool): TS parameter properties replaced by explicit fields.
- `images.ts` imports `./workers/image-worker?nodeWorker` (electron-vite only). `test/ts-hooks.mjs` now resolves `?nodeWorker` to `test/node-worker-stub.mjs` when `MM_STUB_USERDATA` is set (same opt-in as the electron stub); the stub throws if used, so no worker is ever started.

`test/settingsShapes.test.ts` gained three end-to-end tests: each `settings-1.6.x.json` fixture is copied into a temp userData (`MM_STUB_USERDATA`) and `loadSettings()` is asserted to keep saved values (1.6.6 group checkbox -> groupBy month, crf-only -> quality level, boolean indexing -> off; 1.6.7 indexing/performance/prefs; 1.6.8 smart indexing, folders, collision, unknown field kept). Two assertions record real behaviour: unknown startup value `restore` normalises via `parseStartup`, and the default workspace mode is stored absent.

## Commit
bd4419b4 ARCH-B0b: loadSettings importable under unit runner ... (Claude)

## Evidence
- `node --import ./test/ts-hooks.mjs --test test/settingsShapes.test.ts`: tests 6, pass 6, fail 0.
- `npm run typecheck`: clean.
- Full suite (dot reporter, same globs as `npm test`): 1 failure, `repository UI layer allowlist is current` (test/architectureScaffolding.test.ts:118): added `src/renderer/src/thumbRefreshBus.ts` "renderer file is outside a known layer folder". Cause: a stray UNTRACKED file `src/renderer/src/thumbRefreshBus.ts` containing only `export {}`; the real module is the committed `src/renderer/src/store/thumbRefreshBus.ts`. Not created by this task; nothing imports the stray one.
- `npm run build`: passes.
- `npm run qa:ui` (pr matrix): FAIL, 688 checks, 546 pass, 125 fail, 17 untested, 94 blocking (planning/reports/qa-ui-1.6.8.md). Failures are visual diffs on home/library (5-10% pixels) at 100%, "screenshot size differs from baseline" at 150%, and axe `label-content-name-mismatch` on `.library-switcher`. This task changed no renderer/CSS file, so these are not caused by it; they pre-date it (baselines vs current develop UI). Not refreshed (rule: never refresh a baseline for an unexplained diff). No baselines left dirty (`git status test/ui` clean).

## Manager: delete
- `src/renderer/src/thumbRefreshBus.ts` (untracked stray, `export {}`): delete it; this fixes the one failing unit test.

## Not done
- Checkpoint 3 "qa:ui pr 0 diffs": not met; needs a separate triage of the existing home/library/150% diffs and the `.library-switcher` axe label issue (follow-up 3511zz1b).

## Deviations
- Edited `test/ts-hooks.mjs` and added `test/node-worker-stub.mjs` (outside the stated Owns, test infra only) because the `?nodeWorker` import is on the settings chain.
