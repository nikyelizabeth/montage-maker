## STATE (updated 2026-11-13 by Claude)
Last commit: see git log (SEC-packaged-probe-cookie-capture)
Done: cp1 (cookie-probe, sec:cookie PASS), cp3 (SECURITY.md Open line, helper-kind unit test); cp2 = needs owner-attended screenshot (report)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-packaged-probe-cookie-capture
Release: 1.6.11
Lane: A
Size: small
Depends: SEC-packaged-runtime-capture-cookie
Owns: src/main/helperMode.ts, src/main/helperSpawn.ts (probe kinds only), planning/app/checks, planning/reports, docs/SECURITY.md, tests
Must-not-touch: encryption formats, key handling, public release/signing (owner), export defaults, FFmpeg build, `dist:stable`, fuses (GrantFileProtocolExtraPrivileges stays enabled)

# Manager decisions (already made)
- The packaged exe cannot be driven by the harness (inspector fuse off, test hooks unpackaged-only). Do NOT enable either for the check. Follow the existing `--mm-helper=<kind>` pattern (wipe/watchdog, verified by `npm run sec:helpers`): headless, no window.
- Dev channel build only (`dist-dev/win-unpacked/Montage Maker Dev.exe`), isolated user data under %TEMP%, never foreground.

# Checkpoints
1. Helper `--mm-helper=cookie-probe` (reads its own env, isolated userData): sets a cookie with a recognisable value in a partition, flushes, exits; second run reads it back. Check script `sec-packaged-cookie.mjs` also scans the Cookies file bytes for the plain value. Done when `npm run sec:cookie` prints PASS (value survives restart, not in file) with verbatim output in the report.
2. Capture-protection: a packaged helper creates a hidden-capture window with `setContentProtection(true)` as the lock screen does, and the check captures the desktop (existing screenshot tooling in planning/app) and asserts the window area is blank; same window with protection off is visible. If no safe automated way exists, write "needs owner-attended screenshot" in the report; do not fake. Done when both screenshot paths are in the report.
3. Update the "Open" line in docs/SECURITY.md; unit test that unknown helper kinds are still refused.
