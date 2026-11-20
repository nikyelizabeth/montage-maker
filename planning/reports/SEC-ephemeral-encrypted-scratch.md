# SEC-ephemeral-encrypted-scratch
Agent: Claude
Result: partial (code and docs already met; one in-app proof written but not run)

## Finding
Checkpoints 1, 2 and 4 were already delivered by earlier commits (src/main/scratch.ts, the SEC-scratch-intermediates-* series 6e0cd8be0..55b10f4ce, SECURITY.md "Where unencrypted copies can exist" items 2 and 3, which already describe the per-session scratch key and crypto-erase truthfully). Checkpoint 3's `Cache-Control: no-store` is in src/main/mediaProtocol.ts and protectedStreams.ts.

## Tests run (real output)
`node --import ./test/ts-hooks.mjs --test test/mediaProtocolNoStore.test.ts test/scratch.test.ts`: 6 tests, 6 pass, 0 fail (scratch: marker never on disk, destroy makes an old file unopenable and stops an open reader, a new session key cannot open old files).

## Change
`planning/app/checks/sec-scratch-previews.mjs`: now also plays the protected original through `media://`, quits the app, and scans the isolated app data folder (Chromium caches) and the work folder for three 2 KB marker slices of the plain clip (checkpoint 3's "Chromium cache holds no marker bytes").

## Not proven
The harness could not start: `electron.exe` is missing in this worktree and in the fallback main-checkout path (ENOENT). So the Chromium-cache scan has not run, and I did not syntax-check it (node --check was refused). Do not treat checkpoint 3's cache part as passed.

## Follow-up
Run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/sec-scratch-previews.mjs` once electron is installed here (npm install is allowed). No queue file created: it is a re-run only.
