# Release 1.6.0

**Release 1.6.0 done and published**

Time: 2026-11-03 19:34

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.6.0_2026-11-03_1930`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.0.exe`
SHA-256: `968500593F4F96945BCD03FBC4D5077BE7535DCC8582620226264619129D6BAD`

Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.0.exe Montage-Maker-Setup-1.6.0.exe.blockmap).

## Steps
- Preflight ok: master clean, develop at 1.6.0, stable app closed.
- Backup verified: 633 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.6.0_2026-11-03_1930).
- Merged develop into master (1c089efc0b42780eb83f5553bcd38402180ee940 -> abd7e10872fb4e2c3a6d68981fd2c4a854d73e2c).
- npm ci: ok
- npm test output: C:\Users\nickh\Projects\montage-maker-dev\planning\logs\npm-test-1.6.0-20261103-193047.log
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 244904617 bytes, SHA-256 968500593F4F96945BCD03FBC4D5077BE7535DCC8582620226264619129D6BAD.
- Smoke start ok: the built app opened a window.
- git tag v1.6.0: ok
- git branch stable/1.6: ok
- git push: ok
- Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.0.exe Montage-Maker-Setup-1.6.0.exe.blockmap).
