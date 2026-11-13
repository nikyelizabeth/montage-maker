## STATE (updated 2026-11-13 by Claude)
Last commit: (see git log) SEC-hardening-b cp2 CSP + navigation + permissions
Done: cp1 (sandboxed preload, 7 windows), cp2 (CSP tightened, guard-enumeration test, deny-by-default app session permissions; secHardening 10/10, picture-output-open 7/7, typecheck + build + docs:map ok)
Next action: cp3 packaged check needs a `dist` (do when a dev build exists), so start cp4 update-hygiene report (npm script listing Electron/FFmpeg current vs latest + advisories, no auto-upgrade).
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Id: SEC-hardening-electron-ffmpeg-capture-dumps-b
Release: 1.6.11
Lane: A
Size: large
Depends: SEC-hardening-electron-ffmpeg-capture-dumps (cp1 done: fuses + helper mode + window audit test)
Owns: src/main window creation + webPreferences + CSP + navigation guards, src/main FFmpeg spawn path (process launch options only), src/main crash reporter setup (crashSetup.ts), Windows recent-list / jump-list helpers, src/preload (sandbox only), tests, docs/SECURITY.md, planning/reports
Must-not-touch: encryption formats, key handling (3600s1/3600s3* own those), public release/signing (owner)

# Manager decisions (already made)
- RunAsNode fuse is OFF; helpers run as `exe --mm-helper=wipe|watchdog` (helperMode.ts). Never reintroduce ELECTRON_RUN_AS_NODE.
- sandbox:false preload windows are allow-listed in test/secHardening.test.ts; goal is to empty that list (preload only uses contextBridge/ipcRenderer/webFrame/webUtils).

# Checkpoints
1. Sandboxed preload: flip the preload windows (index, player, monitor, picture output, text render, workspace x2) to sandbox:true one by one; done when each opens in the harness (MM_TEST_WINDOW_MODE=desktop), IPC works, and PRELOAD_WINDOWS in secHardening.test.ts shrinks to {}.
2. CSP + navigation: every app page has a strict CSP; will-navigate + setWindowOpenHandler on every window; permission request/check handlers deny by default (Browser asks per site). Done when a test enumerates windows and fails on a missing guard.
3. Packaged check: after the next `dist`, verify fuses (`npx @electron/fuses read`), Browser session (cookie encryption), guest wipe and llama watchdog via --mm-helper.
4. Update hygiene: `npm run` report listing current vs latest Electron/FFmpeg + advisories (no auto-upgrade, manager note).
5. FFmpeg child processes with reduced privileges (restricted token + job object, no network); measure export/convert still work.
6. Screen-capture protection option (WDA_EXCLUDEFROMCAPTURE) for lock screen/Security settings (default ON) and protected preview (option).
7. Crash dumps: minidumps only, local, never uploaded, skipped or scrubbed while a protected area is unlocked; document location + deletion.
8. Windows traces: no Recent Items/jump-list for protected, FILE_ATTRIBUTE_NOT_CONTENT_INDEXED on Library + protected staging, thumbcache limits documented.
Proof: tests per item, docs/SECURITY.md checklist updated, report planning/reports/SEC-hardening-electron-ffmpeg-capture-dumps-b.md.
