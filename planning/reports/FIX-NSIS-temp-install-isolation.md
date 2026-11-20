# FIX-NSIS-temp-install-isolation
Agent: Claude
Result: done (static proof; live proof deferred: needs owner approval)

## Root cause (checkpoint 1)
electron-builder derives both registry keys from appId `com.montagemaker.app`
(`node_modules/app-builder-lib/templates/nsis/multiUser.nsh:8-9`):
- `HKCU\Software\${APP_GUID}` value `InstallLocation`
- `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}` (`UninstallString`)

`installSection.nsh:52` always runs `uninstallOldVersion` first. `installUtil.nsh:155-169` reads the REGISTERED
UninstallString/InstallLocation and `installUtil.nsh:224` runs
`old-uninstaller.exe /S /KEEP_APP_DATA ... _?=$installationDir` on it. A silent `/D=%TEMP%\x` install therefore
uninstalled the owner's registered `%LOCALAPPDATA%\Programs\Montage Maker` before installing to temp, then
overwrote InstallLocation (`installer.nsh:104`). The later temp uninstall then also deleted the shared keys
(`uninstaller.nsh:250-254`). The temp uninstaller itself only removes its own `_?=` folder.

## Fix (checkpoint 2)
New `build/installer.nsh` (auto-included by electron-builder) with `customInit`, which runs in `.onInit`
(`installer.nsi:77-81`) before the install section: if the install is silent and the registered InstallLocation
exists and differs from `$INSTDIR`, exit with code 3 without touching anything. Interactive installs and
normal upgrades (same folder) unchanged; one product identity kept; vault sidecar checks untouched.
Side-by-side verification must use a separate identity (`scripts/dist.mjs private-dev`, appId
`com.montagemaker.app.dev`) or an isolated profile.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/nsisInstallIsolation.test.ts`: tests 3, pass 3, fail 0.
- `npm run typecheck`: clean (tsc --noEmit, no output).

## Static proof (checkpoint 3, per manager override)
No installer was built, installed or uninstalled. By the template reading above: with the guard, a silent `/D=`
install to a folder other than the registered one quits in `.onInit`, before `uninstallOldVersion`, before any
registry write; so a side-by-side folder never registers, and its uninstaller (`_?=` own folder) can only remove
its own folder. Live proof deferred: needs owner approval. Programs was not read, written or recreated.

## Notes / follow-ups
- Not verified by a built installer: the compiled NSIS script was not generated (no build run). Follow-up:
  VERIFY task after the owner restores Programs, building with `dist` and confirming exit code 3 on a refused silent /D=.
- Deviation: Bash `git log` was refused; no commit evidence beyond this session's commit.
