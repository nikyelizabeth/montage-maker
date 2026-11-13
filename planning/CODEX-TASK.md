## STATE (updated 2026-11-13 by Claude)
Last commit: c1bdec87 SEC-hardening-c cp3 (cp4 committed after)
Done: cp1 sec:updates, cp2 capture protection, cp3 crash dumps, cp4 Windows traces (winTraces.ts)
Next action: cp5 FFmpeg reduced privileges: write design note in report (senior-engineer once), measure; native helper => DEFERRED. Then cp6 (packaged check, needs dist: record as untested), report, follow-up file.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Id: SEC-hardening-electron-ffmpeg-capture-dumps-c
Release: 1.6.11
Lane: A
Size: large
Depends: SEC-hardening-electron-ffmpeg-capture-dumps-b (cp1 sandboxed preload + cp2 CSP/navigation/permissions done)
Owns: src/main window creation + webPreferences, src/main FFmpeg spawn path (process launch options only), src/main crashSetup.ts, Windows recent-list / jump-list helpers, settings key for capture protection, tests, docs/SECURITY.md, package.json scripts (update report only), planning/reports
Must-not-touch: encryption formats, key handling (3600s1/3600s3* own those), public release/signing (owner)

# Manager decisions (already made)
- RunAsNode fuse OFF; helpers run as `exe --mm-helper=...`. All app windows are sandbox:true; permissions deny by default (src/main/appPermissions.ts). Keep both enforced by test/secHardening.test.ts.
- Screen-capture protection default ON for lock screen + Security settings; protected preview option. Use BrowserWindow.setContentProtection (WDA_EXCLUDEFROMCAPTURE on Windows 10 2004+). Test hooks must not break screenshots: harness runs with the option forced off via an env var.
- Crash dumps stay local, never uploaded.

# Checkpoints
1. Update hygiene: add `npm run sec:updates` (package.json script, no auto-upgrade) printing current vs latest Electron + the bundled FFmpeg pin + `npm audit --omit=dev` summary. Done when it runs and a test covers the pure formatting/parsing.
2. Screen-capture protection option: setting (default ON for lock/login window + Security settings, optional for protected preview), applied via setContentProtection on the right windows, toggle in Settings > Security. Done when a unit test covers the decision function and a harness check shows the option persists.
3. Crash dumps: minidumps only, local, uploadToServer false, skipped/scrubbed while a protected area is unlocked; document location + deletion in docs/SECURITY.md. Done when a test covers the crashSetup options and the unlocked-protected rule.
4. Windows traces: no Recent Items/jump-list entries for protected files, FILE_ATTRIBUTE_NOT_CONTENT_INDEXED on Library + protected staging (attrib +I or equivalent), thumbcache limits documented. Done when a test covers the helper and SECURITY.md lists residual traces.
5. FFmpeg children with reduced privileges (restricted token + job object, no network): design note first (senior-engineer once), measure export/convert still work. If it needs a native helper, record as DEFERRED with reason.
6. Packaged check after the next `dist`: `npx @electron/fuses read`, Browser session cookie encryption, guest wipe and llama watchdog via --mm-helper; record in the report.
Proof: tests per item, docs/SECURITY.md checklist updated, report planning/reports/SEC-hardening-electron-ffmpeg-capture-dumps-c.md.
