## STATE (updated 2026-11-21T19:12:00Z by cursor)
Last commit: (this commit) VERIFY-installer-live-dev done — Dev install/vault/guard PASS; owner mtimes unchanged (cursor)
Done: step0–6 all PASS (build SHA 3dbadccc…; INSTALL/UNINSTALL_EXIT=0; NEW_VAULT_COUNT=0; OWNER_*_MTIME_UNCHANGED=True)
Next action: none — Status done
Failing: none
Files in progress (uncommitted): none (dirty entry paths left untouched)

# Task

Status: done
Overlap-ok: yes
Id: VERIFY-installer-live-dev
Release: 1.6.22
Lane: A
Model: opus
Agents: cursor,claude-opus
Size: small
Depends: 1.6.22 cut (R-release-1.6.22 published first)
Owns: planning/reports/VERIFY-installer-live-dev.md, dist-dev/ (build output only)
Must-not-touch: %LOCALAPPDATA%\Programs\Montage Maker (owner's stable install), %APPDATA%\Montage Maker Stable, any registry key of com.montagemaker.app (stable), dist/, the release repo (NO --upload, NO publish), hardware settings, the owner's open apps
Output: see git log for VERIFY-installer-live-dev commit (cursor)

# Goal
OWNER APPROVED (2026-11-21 04:12 PT, in chat, to the manager) ONE live installer test using the separate DEV identity (appId com.montagemaker.app.dev, productName "Montage Maker Dev"), which cannot collide with the owner's stable install. Verify the NSIS guard (build/installer.nsh) and the vault on a real install. Use ONLY the dev identity. Never private-dev (it shares the stable identity) and never the stable Setup.

# Steps (quote output for each; any surprise -> STOP, Result: blocked, touch nothing more)
0. PRECHECK, before building:
   - Record path + mtime of `%LOCALAPPDATA%\Programs\Montage Maker` and `%APPDATA%\Montage Maker Stable`, and dump (read-only) the HKCU Uninstall + Software keys whose name/DisplayName contains "Montage Maker" (reg query ... /s /f "Montage Maker").
   - If ANY "Montage Maker Dev" install is already registered (HKCU\Software\<dev APP_GUID> InstallLocation or an Uninstall entry with DisplayName "Montage Maker Dev"), STOP with Result: blocked ("owner has a Dev install; not touching it"). Also stop if a "Montage Maker Dev" process is running.
1. Build: `node scripts/dist.mjs` (dev mode; NO --upload, NO --sign). Output in dist-dev/. Quote the installer name + SHA-256 (certutil).
2. Install silently: `"<dev Setup>.exe" /S /D=%TEMP%\mm-verify-dev-inst` (the /D path must be the last argument). INSTALL_EXIT, exe present, resources\vault\mm-vault.exe + .sha256 present and matching.
3. Launch the installed dev app once with MONTAGE_USER_DATA/MM_DATA under %TEMP%\mm-verify-dev-data, MM_TEST_WINDOW_MODE=desktop (desktop 2/3/4 if available), MM_KEY_VAULT unset: NEW_VAULT_COUNT=0 and VAULT_CHILD_OF_APP=0. Kill only the PID you started. Leave any pre-existing process alone.
4. Uninstall silently: `"%TEMP%\mm-verify-dev-inst\Uninstall Montage Maker Dev.exe" /S _?=%TEMP%\mm-verify-dev-inst`. UNINSTALL_EXIT. Then remove the temp inst/data folders you created.
5. POSTCHECK: the same paths, mtimes and registry dump as step 0. OWNER_PROGRAMS_MTIME_UNCHANGED=True, OWNER_STABLE_MTIME_UNCHANGED=True, stable registry keys identical. Any difference -> report HIGH at once.
6. Guard check (static + harmless): quote build/installer.nsh customInit and confirm (from the step 0/5 registry dumps) that the dev install registered only under the dev keys.

Result: done with all PASS lines quoted; otherwise blocked/HIGH.


## Runner 2026-11-21T05:02:25: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

