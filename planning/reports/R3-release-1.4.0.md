# Release 1.4.0

**Release 1.4.0 done and published**

Time: 2026-11-02 15:13

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.4.0_2026-11-02_1509`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.4.0.exe`
SHA-256: `3A256BB75E6AB5D3C574AC8601314618636BD93F83805256FA3F2B3C3B2F3E74`

Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.4.0.exe Montage-Maker-Setup-1.4.0.exe.blockmap).

## Steps
- Preflight ok: master clean, develop at 1.4.0, stable app closed.
- Backup verified: 314 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.4.0_2026-11-02_1509).
- Merged develop into master (8373df6957a374ef46032e50af41d78169222abd -> 367b29095335f523754bf7ee3ee679a14e0f2ca8).
- npm ci: ok
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 244462420 bytes, SHA-256 3A256BB75E6AB5D3C574AC8601314618636BD93F83805256FA3F2B3C3B2F3E74.
- Smoke start ok: the built app opened a window.
- git tag v1.4.0: ok
- git branch stable/1.4: ok
- git push: ok
- Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.4.0.exe Montage-Maker-Setup-1.4.0.exe.blockmap).
