# SEC-hardening-electron-ffmpeg-capture-dumps
Agent: Claude
Result: partial (checkpoint 1 of the task; remainder in queue/3600s2b-SEC-hardening-electron-ffmpeg-capture-dumps-b.md)

## Done (item 2, fuses + window audit)
- `package.json` `build.electronFuses`: runAsNode off, NODE_OPTIONS off, `--inspect` off, onlyLoadAppFromAsar on, embedded ASAR integrity on, cookie encryption on (applied by electron-builder at package time; `@electron/fuses` is its dependency).
- RunAsNode was in use by two helpers (`guest.ts` wipe, `ai/llamaServer.ts` watchdog). Replaced by helper mode: `src/main/helperSpawn.ts` (pure) + `src/main/helperMode.ts` (first import of main/index.ts; runs the existing script constant, then aborts module evaluation so no profile/crash-marker/window code runs). Node-mode `-e` form kept for tests/dev (`process.versions.electron` decides).
- `test/secHardening.test.ts` (6 tests): every `webPreferences` in src/main has contextIsolation, no nodeIntegration/webSecurity:false, sandbox true except an explicit preload allow-list (7 windows), direct window constructors limited to browser.ts + ipcGuard.ts, helper flag/spawn forms, fuse config, no live ELECTRON_RUN_AS_NODE use.
- `docs/SECURITY.md`: new "Electron hardening checklist" section; `docs/MAP.md` regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/secHardening.test.ts test/llama.test.ts test/accounts.test.ts`: tests 41, pass 41, fail 0.
- `npm run typecheck`: ok. `npm run build`: ok (out/main/index.js bundles helperMode).
- Full `npm test` not run (partial task; run before the last commit of the stage).

## Not verified (honest)
- A real Electron launch of `--mm-helper=...` and a packaged build with the fuses: the command was refused in this session. Queued as checkpoint 3 of the follow-up.
- Windows still `sandbox:false` for the app's own preload windows (allow-listed, follow-up cp1).

## Not done (follow-up 3600s2b)
Sandboxed preload, CSP/navigation/permission audit, update-hygiene report, FFmpeg low-privilege spawn, capture protection, crash dumps, Windows Recent/indexing traces.

## Codex decision
RunAsNode could not simply be disabled (two helpers depend on it); chose a re-launch-with-flag helper mode over a utilityProcess because the wipe helper must outlive the app.
