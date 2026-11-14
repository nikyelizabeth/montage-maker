# SEC-hardening-electron-ffmpeg-capture-dumps-b
Agent: Claude
Result: partial (cp1, cp2 done; cp3-cp8 moved to queue/3600s2c)

## Commits
- 228370cf cp1: all 7 app windows (main, player, monitor, picture output, text render, workspace x2) are `sandbox:true`. The preload bundle only requires `electron`.
- cae35385 cp2: CSP adds `object-src/base-uri/form-action 'none'`; deny-by-default permission handlers on the app session (`src/main/appPermissions.ts`, `sessionPermissions.ts`); tests for guards and CSPs.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/secHardening.test.ts`: 10 tests, 10 pass, 0 fail.
- `npm run typecheck`: clean. `npm run build`: ok. `npm run docs:map` regenerated (check was stale before).
- Harness (`hw.ps1 check picture-output-open.mjs`, desktop mode): 7 pass, 0 fail, run after cp1 and again after cp2. This shows the sandboxed main + picture-output windows get IPC.

## Notes / decisions
- Test now enforces: every window `sandbox:true`; only the app preload (listed windows); no Node imports in the preload; every `create*` window factory in ipcGuard has setWindowOpenHandler + will-navigate (picker is an explicit exception: its form navigation is handled in pickerRole.ts).
- Permissions allowed from our own pages only: media (camera/mic preview), fullscreen, clipboard-sanitized-write. Device (USB/HID/serial) denied. The Browser partitions keep their own per-site handlers.
- Not harness-checked: player, monitor and workspace windows opening sandboxed (same preload and createAppWindow path as the checked windows); camera preview under the new permission handler. A later in-app pass should cover them.
- Full `npm test` not run this session (the rules want it before the last commit of the stage).

## Not done (follow-up queue/3600s2c)
cp3 packaged check, cp4 update hygiene report, cp5 FFmpeg reduced privileges, cp6 capture protection, cp7 crash dumps, cp8 Windows traces.
