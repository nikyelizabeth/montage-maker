# Release 1.4.1

**Release 1.4.1 done and published**

Time: 2026-11-02 19:11

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.4.1_2026-11-02_1907`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.4.1.exe`
SHA-256: `0F44E3E96244283195DCF2C523CE034F07D7A5E432173F255CCE0EE9EB64BE68`

Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.4.1.exe Montage-Maker-Setup-1.4.1.exe.blockmap).

## Steps
- Preflight ok: master clean, develop at 1.4.1, stable app closed.
- Backup verified: 496 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.4.1_2026-11-02_1907).
- Merged develop into master (367b29095335f523754bf7ee3ee679a14e0f2ca8 -> e50d7a19850deba333da42656beed1d2787fba03).
- npm ci: ok
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 244704010 bytes, SHA-256 0F44E3E96244283195DCF2C523CE034F07D7A5E432173F255CCE0EE9EB64BE68.
- Smoke start ok: the built app opened a window.
- git tag v1.4.1: ok
- git branch -f stable/1.4: ok
- git push: ok
- Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.4.1.exe Montage-Maker-Setup-1.4.1.exe.blockmap).
