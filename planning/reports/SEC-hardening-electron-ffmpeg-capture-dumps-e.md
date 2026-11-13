# SEC-hardening-electron-ffmpeg-capture-dumps-e
Agent: Claude
Result: partial

## What was done
Checkpoint 1 (packaged check) on a dev-channel build (`npm run dist`, output `dist-dev/win-unpacked/Montage Maker Dev.exe`, v1.6.10). No `dist:stable`.

Verbatim `npm run sec:fuses` (new script, runs `electron-fuses read` on that exe):
```
Analyzing app: Montage Maker Dev.exe
Fuse Version: v1
  RunAsNode is Disabled
  EnableCookieEncryption is Enabled
  EnableNodeOptionsEnvironmentVariable is Disabled
  EnableNodeCliInspectArguments is Disabled
  EnableEmbeddedAsarIntegrityValidation is Enabled
  OnlyLoadAppFromAsar is Enabled
  LoadBrowserProcessSpecificV8Snapshot is Disabled
  GrantFileProtocolExtraPrivileges is Enabled
  undefined is Enabled
```
RunAsNode/NODE_OPTIONS/inspect off, asar-only, integrity and cookie encryption on, as required.

Helpers via `--mm-helper=` on the packaged exe (new check `planning/app/checks/sec-packaged-helpers.mjs`, `npm run sec:helpers`):
```
wipe helper exit 0 dir exists after: false
watchdog exit 0 victim alive after: false
PASS packaged helpers: wipe removed the guest dir, watchdog killed the orphan child and exited 0
```

## Bug found and fixed
The first run (against the earlier build) showed the wipe helper deleted the folder but never exited (`exit null` at 30 s): Electron keeps the helper process alive after its async work, unlike plain Node. Fix: `process.exit(0)` at the end of `WIPE_HELPER_SCRIPT` (src/main/guest.ts). After rebuilding, exit code 0.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/accounts.test.ts`: 15 tests, 15 pass, 0 fail (includes "wipe helper process").
- `npm run typecheck`: clean.
- Full `npm test` not run (not the last commit of a stage by this task's scope; change is one line in the helper script plus a package.json script).

## Not done (honest)
- Runtime check of Browser cookie encryption in the packaged app, and the lock-screen-excluded-from-screenshot check: need a visible app window and a screenshot of the real screen; the packaged build has no test hooks and no safe unattended way here. Left open in docs/SECURITY.md "Open" line. Fuse `EnableCookieEncryption` is verified on, which is the static half.
- `GrantFileProtocolExtraPrivileges` is Enabled: not changed (renderer may rely on file://); recorded as a follow-up to review.
- Checkpoint 2 (optional, route library embedder/analyse/benchmark spawns through `localArgs`): not done.

## Follow-ups
Runtime packaged capture/cookie check (owner-visible window) and fuse review: not queued as a file (CODEX-TASK.md had no "Manager stop"; scope is small); listed here and in SECURITY.md.

## Manager: delete
None.
