## STATE (updated 2026-11-19 by Claude)
Last commit: 0954bc0b8
Done: cp1 (via 019d48561, sec:cookie re-run PASS), cp3, cp4 (c26db6fca)
Next action: none; cp2 capture screenshot is owner-attended
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-packaged-runtime-capture-cookie
Release: 1.6.11
Lane: A
Size: small
Depends: SEC-hardening-electron-ffmpeg-capture-dumps-e
Owns: planning/reports, planning/app/checks, docs/SECURITY.md, tests
Must-not-touch: encryption formats, key handling, public release/signing (owner), export defaults, FFmpeg build, `dist:stable`

# Manager decisions (already made)
- Fuses and `--mm-helper` wipe/watchdog already verified on the dev build (`npm run sec:fuses`, `npm run sec:helpers`); do not redo.
- Use the dev channel build only (`dist-dev/win-unpacked/Montage Maker Dev.exe`), isolated MONTAGE_USER_DATA under %TEMP%, desktop window mode (never foreground).

# Checkpoints
1. Start the packaged dev exe with isolated user data; confirm Browser cookie encryption works (a cookie set in the Browser survives restart and the cookie store file does not contain the plain value). Done when the report has the verbatim result.
2. With a protected profile, take a screenshot of the real desktop at the lock screen: the app window must be blank/excluded (capture protection default on); unlocked app is still capturable. Done when the report has both screenshot paths.
3. Review the `GrantFileProtocolExtraPrivileges` fuse: if the renderer does not need file:// extra privileges, set it Disabled in scripts/dist config and re-run `npm run sec:fuses`; otherwise record why it stays on in docs/SECURITY.md.
4. Update the "Open" line in docs/SECURITY.md.
Proof: report planning/reports/SEC-packaged-runtime-capture-cookie.md.
