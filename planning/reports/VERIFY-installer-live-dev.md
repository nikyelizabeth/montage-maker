# VERIFY-installer-live-dev

Agent: cursor
Result: done
Release: 1.6.22
Date: 2026-11-21

## Journey / goal
Live NSIS + vault verify for the separate DEV identity only (`com.montagemaker.app.dev` / "Montage Maker Dev"). Stable install untouched.

## Depends
Met: `planning/release-result.md` reads **Release 1.6.22 done and published** (Time: 2026-11-21 10:55; installer SHA-256 `DC857F6F…7892` on releases repo). Prior sessions waited while cut was STOPPED; this session continued from that dependency.

## Dirty tree on entry (not committed)
`git status --short` had hundreds of dirty entry paths (docs shots/journeys/health, planning/app shots & checks, etc.). Listed here only; none staged or committed. Owns: this report + `dist-dev/` build output (not committed).

## Steps

### 0. PRECHECK — PASS
```
OWNER_PROGRAMS_PATH=C:\Users\nickh\AppData\Local\Programs\Montage Maker
OWNER_PROGRAMS_MTIME=2026-11-21T04:12:04.9604405-08:00
OWNER_STABLE_PATH=C:\Users\nickh\AppData\Roaming\Montage Maker Stable
OWNER_STABLE_MTIME=2026-11-21T00:24:32.5396095-08:00
NO_DEV_UNINSTALL=True
NO_DEV_PROCESS=True
```
Uninstall search (Montage Maker): only stable key
`HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\a1e85603-2816-52c8-b224-eeb370435984`
DisplayName `Montage Maker 1.6.21`. Software key same GUID → InstallLocation Programs\Montage Maker.
No "Montage Maker Dev" uninstall/Software InstallLocation. No Montage process running.
Precheck dumps saved under `%TEMP%\mm-verify-dev-precheck\`.

### 1. Build — PASS
`npm run dist` (= `node scripts/dist.mjs dev`; no `--upload`, no `--sign`). Exit 0.
```
INSTALLER=C:\Users\nickh\Projects\montage-maker-dev\dist-dev\Montage-Maker-Setup-1.6.22.exe
Length=185121888
SHA256=3dbadcccfde1e7188651a340c2ed0933e8208aee53b5c8ea4ff01781351a02bf
EXE_IN_UNPACKED=True  (dist-dev\win-unpacked\Montage Maker Dev.exe)
```

### 2. Silent install to TEMP — PASS
```
SETUP=...\dist-dev\Montage-Maker-Setup-1.6.22.exe
INSTALL_DIR=%TEMP%\mm-verify-dev-inst
INSTALL_EXIT=0
EXE_PRESENT=True  (Montage Maker Dev.exe)
VAULT_PRESENT=True
VAULT_SHA_PRESENT=True
VAULT_ACTUAL=1f64fe5a138822e158f83a804261118d757ea826c8ec638c6c25cf052c5b022f
VAULT_EXPECTED=1f64fe5a138822e158f83a804261118d757ea826c8ec638c6c25cf052c5b022f
VAULT_MATCH=True
```
Dev registered only under:
`HKCU\...\Uninstall\3270c10e-fb9a-5242-a549-424005aad384` DisplayName `Montage Maker Dev 1.6.22`
(InstallLocation path under TEMP; stable `a1e85603-…` unchanged.)

### 3. Launch once, vault dark — PASS
```
PREEXISTING_VAULT_PIDS=
MM_KEY_VAULT_SET=False
APP_PID=57964
NEW_VAULT_COUNT=0
VAULT_CHILD_OF_APP=0
KILLED_APP_PID=57964
APP_GONE=True
```
MONTAGE_USER_DATA/MM_DATA=`%TEMP%\mm-verify-dev-data`; MM_TEST_WINDOW_MODE=desktop; MM_KEY_VAULT unset. Only primary display (no desktop 2/3/4).

### 4. Silent uninstall + temp cleanup — PASS
```
UNINST=%TEMP%\mm-verify-dev-inst\Uninstall Montage Maker Dev.exe
UNINSTALL_EXIT=0
INST_REMAINING=False
DATA_REMAINING=False
```
Dev uninstall + Software keys gone after uninstall (`3270c10e-…` ERROR not found).

### 5. POSTCHECK — PASS
```
AFTER_OWNER_PROGRAMS=C:\Users\nickh\AppData\Local\Programs\Montage Maker
AFTER_OWNER_PROGRAMS_MTIME=2026-11-21T04:12:04.9604405-08:00
OWNER_PROGRAMS_MTIME_UNCHANGED=True
AFTER_OWNER_STABLE=C:\Users\nickh\AppData\Roaming\Montage Maker Stable
AFTER_OWNER_STABLE_MTIME=2026-11-21T00:24:32.5396095-08:00
OWNER_STABLE_MTIME_UNCHANGED=True
```
Stable uninstall/Software keys identical to step 0 (DisplayName Montage Maker 1.6.21, InstallLocation Programs\Montage Maker).

### 6. Guard check — PASS
`build/installer.nsh` `customInit` (quoted):
```
!macro customInit
  ${If} ${Silent}
    ReadRegStr $R8 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${If} $R8 != ""
    ${AndIf} $R8 != "$INSTDIR"
      ; Exit code 3: refused, nothing was touched.
      SetErrorLevel 3
      Quit
    ${EndIf}
  ${EndIf}
!macroend
```
Live evidence: silent Dev install with `/D=%TEMP%\mm-verify-dev-inst` succeeded (exit 0) because Dev uses a separate appId/`INSTALL_REGISTRY_KEY` (`3270c10e-…`), not the stable GUID (`a1e85603-…`). Owner Programs mtime unchanged; stable registry untouched. Dev uninstall removed only Dev keys.

## Codex decision
Used `npm run dist` (package.json → `node scripts/dist.mjs dev`) as the allowed form of the task’s step-1 build; no upload/sign.

## Follow-ups
None.

## Not done
None.
