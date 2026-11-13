## STATE (updated 2026-11-13 by Claude)
Last commit: (this commit) SEC-hardening cp1: fuses + helper mode + window audit test
Done: cp1 (item 2 fuses, helper mode, window audit test)
Next action: run queue/3600s2b (sandboxed preload, CSP/nav/permissions, packaged check, items 3-6)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Id: SEC-hardening-electron-ffmpeg-capture-dumps
Release: 1.6.11 (owner approved 2026-11-11 17:48: items 2-6)
Lane: A
Size: large
Depends: none
Owns: electron-builder / packaging config (fuses only), src/main window creation + webPreferences + CSP + navigation guards, src/main FFmpeg spawn path (process launch options only), src/main crash reporter setup, the Windows integration helpers for recent lists / jump lists, tests, docs/SECURITY.md, planning/reports
Must-not-touch: encryption formats, key handling (3600s1 owns those), public release/signing (owner)

# Items (owner-approved)
2. Electron fuses + hardening: flip fuses at package time â€” RunAsNode off, EnableNodeOptionsEnvironmentVariable off, EnableNodeCliInspectArguments off (release builds), OnlyLoadAppFromAsar on, EnableEmbeddedAsarIntegrityValidation on, EnableCookieEncryption on (check the Browser session still works). Audit EVERY BrowserWindow/WebContentsView: sandbox true, contextIsolation true, nodeIntegration false, webSecurity true, strict CSP for app pages, will-navigate/setWindowOpenHandler guards, permission request handler (deny by default; Browser asks per site). Add a test that enumerates window creation and fails on any weaker setting.
3. Update hygiene: a script/report that lists current vs latest Electron (Chromium) and FFmpeg versions and their security advisories (no auto-upgrade; produce an "update recommended" note for the manager). Run FFmpeg child processes with reduced privileges (low integrity / AppContainer like the plugin scanner, or at least a restricted token + job object with no network) â€” measure that exports/conversions still work.
4. Screen-capture protection (option, Settings â†’ Security, default ON for the lock screen and Security settings, OFF for normal editing): SetWindowDisplayAffinity(WDA_EXCLUDEFROMCAPTURE) on the lock screen, Security/Preferences-Security section, and (option) whenever protected media is visible in the preview. Document limits (hardware capture devices, photos of the screen).
5. Crash dumps: ensure crash reporting never uploads, keeps only minidumps (no full memory), writes them locally, and while any protected area is unlocked either skips dumps or scrubs them; document where they live and how to delete them.
6. Windows traces: do not add protected projects/files/exports to Windows Recent Items or jump lists (app.addRecentDocument / SHAddToRecentDocs â€” skip for protected), mark the Library and protected staging folders not-content-indexed (FILE_ATTRIBUTE_NOT_CONTENT_INDEXED) so Windows Search does not index them, and avoid Explorer thumbnail generation for protected items where possible (note thumbcache limits honestly).
Proof: tests for each item; a security checklist section in docs/SECURITY.md updated; report planning/reports/SEC-hardening-electron-ffmpeg-capture-dumps.md. Split into numbered follow-ups if larger than a safe checkpoint.
