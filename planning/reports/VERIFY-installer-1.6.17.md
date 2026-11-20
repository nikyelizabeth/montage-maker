# VERIFY-installer-1.6.17 (retry)

Agent: cursor
Result: blocked
Date: 2026-11-20

Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.17.exe`  
Procedure: planning/reports/PREP-1.6.16.md "Installer / vault check" steps 1–4 (+ step 0 hash from task).

## HIGH (stop)

Silent install to `%TEMP%\mm-verify-1.6.17-inst` + silent uninstall of that temp copy **deleted** the owner's installed app at `%LOCALAPPDATA%\Programs\Montage Maker`.

- Before: `EXISTS mtime=2026-11-18T19:44:17.9967538Z`
- After: `MISSING` (`OWNER_PROGRAMS_EXISTS=False`, `OWNER_PROGRAMS_MTIME_UNCHANGED=False`)

Stable AppData was **not** touched:
- Before/after: `EXISTS mtime=2026-11-18T19:59:33.8039013Z` (`OWNER_STABLE_MTIME_UNCHANGED=True`)

Likely cause: electron-builder/NSIS shares one Uninstall registry entry per product; `/D=%TEMP%\…` overwrote that entry, and uninstall with `_?=%TEMP%\…` still removed the previously registered Programs location (or equivalent cleanup). This is a packaging/installer isolation failure for side-by-side temp verify installs — not a vault-dark failure.

**Owner action needed:** restore Programs install from a known-good Setup (this agent must not write into `%LOCALAPPDATA%\Programs\Montage Maker`). Profiles/keys under `%APPDATA%\Montage Maker Stable` still present with unchanged mtime.

## Steps (verbatim)

### 0. Installer SHA-256
```
certutil -hashfile ...\Montage-Maker-Setup-1.6.17.exe SHA256
5c24f0a68ff81f10d0eff240ad5993525f3bcf1d0b064a17acbe9e31a54e35e3
CertUtil: -hashfile command completed successfully.

STEP0_EXPECTED=5C24F0A68FF81F10D0EFF240AD5993525F3BCF1D0B064A17ACBE9E31A54E35E3
STEP0_ACTUAL=5C24F0A68FF81F10D0EFF240AD5993525F3BCF1D0B064A17ACBE9E31A54E35E3
STEP0_MATCH=True
```
PASS.

### 1. Silent install to %TEMP%
```
BEFORE_OWNER_PROGRAMS=EXISTS mtime=2026-11-18T19:44:17.9967538Z attrs=Directory
BEFORE_OWNER_STABLE=EXISTS mtime=2026-11-18T19:59:33.8039013Z attrs=Directory
SETUP=C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.17.exe
INST=C:\Users\nickh\AppData\Local\Temp\mm-verify-1.6.17-inst
INSTALL_EXIT=0
EXE=C:\Users\nickh\AppData\Local\Temp\mm-verify-1.6.17-inst\Montage Maker.exe
EXE_EXISTS=True
```
PASS (temp install only; `MM_TEST_WINDOW_MODE=desktop`; only primary display — no desktop 2/3/4).

### 2. Vault exe + .sha256 match
```
VAULT_EXISTS=True
SHA_EXISTS=True
EXPECTED=dd973ddb02be1ef7a5298a2807aa9d38f989121433649ef2ad440ef2ac6522b0
ACTUAL=dd973ddb02be1ef7a5298a2807aa9d38f989121433649ef2ad440ef2ac6522b0
HASH_MATCH=True
```
PASS.

### 3. Vault stays dark without MM_KEY_VAULT
```
PREEXISTING_VAULT_PIDS=30088
MM_KEY_VAULT_SET=False
NEW_VAULT_COUNT=0
VAULT_CHILD_OF_APP=0
APP_PID=67520
```
PASS. Pre-existing `mm-vault` PID 30088 left alone; only test app PID 67520 killed.

### 4. Silent uninstall + owner untouched
```
UNINST=...\mm-verify-1.6.17-inst\Uninstall Montage Maker.exe
UNINSTALL_EXIT=0
INST_REMAINING=False
DATA_REMAINING=False
AFTER_OWNER_PROGRAMS=MISSING
AFTER_OWNER_STABLE=EXISTS mtime=2026-11-18T19:59:33.8039013Z attrs=Directory
OWNER_PROGRAMS_MTIME_UNCHANGED=False
OWNER_STABLE_MTIME_UNCHANGED=True
OWNER_PROGRAMS_EXISTS=False
OWNER_STABLE_APPDATA_EXISTS=True
DISPLAY_NOTE=only primary display present; used %TEMP% install (desktop 2/3/4 not available)
```
FAIL (HIGH): temp folders cleaned, but owner Programs directory removed.

## Dirty on entry (not committed)
Large unrelated dirty set (shots, checks, queue leftovers, reports, deleted ALERTs, untracked `Testing/`, etc.). Listed for the log; not staged. Owns is only this report (+ required STATE/LOG/REPORT updates).

## Follow-ups
1. Owner: reinstall Programs from known-good Setup (agent must not).
2. Queue: NSIS/side-by-side install isolation so temp `/D=` verify installs cannot unregister or delete `%LOCALAPPDATA%\Programs\Montage Maker` (see queue file written this session).

## Decisions
- Stopped after HIGH; did not reinstall into Programs.
- Did not kill pre-existing mm-vault 30088.
- Product name in this Setup is `Montage Maker` (not Dev).
