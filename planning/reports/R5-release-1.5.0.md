# Release 1.5.0

**Release 1.5.0 done and published**

Time: 2026-11-03 00:51

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.5.0_2026-11-03_0047`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.5.0.exe`
SHA-256: `B522E32C83877A06C4115A17893A65D434595DF2C553EACAEC7635F307D9463C`

Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.5.0.exe Montage-Maker-Setup-1.5.0.exe.blockmap).

## Steps
- Preflight ok: master clean, develop at 1.5.0, stable app closed.
- Backup verified: 620 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.5.0_2026-11-03_0047).
- Merged develop into master (e50d7a19850deba333da42656beed1d2787fba03 -> 1c089efc0b42780eb83f5553bcd38402180ee940).
- npm ci: ok
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 244761475 bytes, SHA-256 B522E32C83877A06C4115A17893A65D434595DF2C553EACAEC7635F307D9463C.
- Smoke start ok: the built app opened a window.
- git tag v1.5.0: ok
- git branch stable/1.5: ok
- git push: ok
- Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.5.0.exe Montage-Maker-Setup-1.5.0.exe.blockmap).
