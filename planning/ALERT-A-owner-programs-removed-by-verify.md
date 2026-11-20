# ALERT A — owner Programs removed by VERIFY-installer-1.6.17

Time: 2026-11-20 (cursor session VERIFY-installer-1.6.17-retry)

HIGH: Silent install of `Montage-Maker-Setup-1.6.17.exe` to `%TEMP%\mm-verify-1.6.17-inst` then silent uninstall deleted `%LOCALAPPDATA%\Programs\Montage Maker`.

- Before: EXISTS mtime=2026-11-18T19:44:17.9967538Z
- After: MISSING
- `%APPDATA%\Montage Maker Stable` untouched (mtime 2026-11-18T19:59:33.8039013Z unchanged)

Owner must reinstall Programs from a known-good Setup. Agent must not restore that path.

Evidence: planning/reports/VERIFY-installer-1.6.17.md  
Follow-up queued: planning/queue/0500z1-FIX-NSIS-temp-install-isolation.md
