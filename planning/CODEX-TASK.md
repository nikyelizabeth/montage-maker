## STATE (updated 2026-11-21T12:59:00Z by cursor)
Last commit: 0e9d275ca PREP-1.6.22: version 1.6.22, What's new Shared layers section, report (Claude)
Done: none (Depends unmet)
Next action: wait for R-release-1.6.22 published, then run steps 0–6 of VERIFY-installer-live-dev
Failing: none
Files in progress (uncommitted): planning/reports/VERIFY-installer-live-dev.md, planning/CODEX-REPORT.md, planning/CODEX-LOG.md, planning/CODEX-TASK.md (this STATE); 685 dirty entry paths left untouched

# Task

Status: ready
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
