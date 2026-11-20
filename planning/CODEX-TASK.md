## STATE (updated 2026-11-20T11:04:30Z by cursor)
Last commit: 64f8f9456 1.6.17 VERIFY-installer: HIGH — temp NSIS uninstall deleted owner Programs; vault-dark OK (cursor)
Done: step0 hash match; temp silent install; vault hash match; vault dark NEW_VAULT_COUNT=0; report HIGH + follow-up 0500z1 + ALERT
Next action: none — Status blocked (HIGH: Programs removed); owner restore + FIX-NSIS queued
Failing: HIGH — silent temp uninstall deleted %LOCALAPPDATA%\Programs\Montage Maker (Stable AppData untouched)
Files in progress (uncommitted): none for this task; entry dirty left alone

# Task

Status: blocked
Id: VERIFY-installer-1.6.17-retry
Release: 1.6.17
Lane: A
Model: sonnet
Agents: cursor,claude-opus
Size: small
Depends: none
Owns: planning/reports/VERIFY-installer-1.6.17.md
Must-not-touch: src/, native/, test/, scripts/, the owner's installed app and its data, profiles, keys, release repo/drafts, hardware settings
Output: 64f8f9456

# Goal
Retry of VERIFY-installer-1.6.17 (first attempt blocked: the Claude agent's shell was denied). Use an agent with a working PowerShell/terminal (Cursor preferred). Follow exactly the procedure in planning/reports/PREP-1.6.16.md "Installer / vault check" steps 1-4 on C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.17.exe:
0. certutil SHA-256 must equal 5C24F0A68FF81F10D0EFF240AD5993525F3BCF1D0B064A17ACBE9E31A54E35E3.
1. Silent install to %TEMP%\mm-verify-1.6.17-inst (NEVER over the owner install). Windows on desktop 2/3/4 if available (MM_TEST_WINDOW_MODE=desktop).
2. Vault exe + .sha256 present and matching.
3. Launch installed app with MONTAGE_USER_DATA/MM_DATA under %TEMP%\mm-verify-1.6.17-data, MM_KEY_VAULT unset: NEW_VAULT_COUNT=0, VAULT_CHILD_OF_APP=0. Leave any pre-existing mm-vault process alone. Kill only the test instance you started.
4. Silent uninstall that temp copy; temp folders gone; owner Programs / Stable AppData untouched (paths + mtimes before/after).

Result: done with quoted output per step. Any failure = report as HIGH and stop. If no agent with a shell is available, write Result: waiting with the reason (do not loop).
