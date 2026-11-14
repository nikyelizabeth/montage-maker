# SEC-packaged-probe-cookie-capture
Agent: Claude
Result: done (checkpoint 2 = "needs owner-attended screenshot", as the task allows)

## What
- New headless helper kind `--mm-helper=cookie-probe` (src/main/helperSpawn.ts kind list, src/main/helperMode.ts `runCookieProbe`). Env-driven, userData must be under the OS temp dir (refuses otherwise), no window, writes a result JSON, `app.exit(0)`.
- `npm run sec:cookie` -> planning/app/checks/sec-packaged-cookie.mjs: runs the rebuilt dev exe (`npm run dist`) twice (set, then get after restart) and scans every file under the isolated userData for the plain value.
- test/secHardening.test.ts: `cookie-probe` accepted, `shell` and `cookie` still refused.
- docs/SECURITY.md Open line updated.

## Checks (verbatim)
```
set run {"code":0,"result":{"ok":true,"mode":"set"}}
get run {"code":0,"result":{"ok":true,"mode":"get","value":"MMPROBE-PLAINCOOKIEVALUE-uub8nh6e"}}
files scanned: 38 cookie db files: Partitions\mm-cookie-probe\Network\Cookies
files containing the plain value: none
PASS packaged cookie probe: value survives restart, not present in any userData file
```
secHardening.test.ts: 10 pass, 0 fail. `npm run typecheck`: clean.

## Checkpoint 2 (capture protection): not done, no fake
A packaged probe window needs a new `new BrowserWindow(` call. `secHardening` pins the allowed window makers to browser.ts and ipcGuard.ts, so a new maker means a reviewed window factory and a security-test allow-list change, and the check flashes a window on the owner's desktop. I did not weaken that test. Needs an owner-attended screenshot (or a reviewed probe-window factory as a separate task). No screenshot paths exist.

## Deviations / notes
- Full `npm test` not run (small task; the last commit of a stage only).
- Untracked `test/j2kProbe.scratch.test.ts` is not mine; not committed.
