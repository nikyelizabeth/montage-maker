# Release 1.3.2

**Release 1.3.2 done and published**

Time: 2026-11-02 04:15

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.3.2_2026-11-02_0411`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.3.2.exe`
SHA-256: `99E3755943B4429B786184BEA34A943EAE3DC824E07E0ECA272EAEDB8853D36F`

Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.3.2.exe Montage-Maker-Setup-1.3.2.exe.blockmap).

## Steps
- Preflight ok: master clean, develop at 1.3.2, stable app closed.
- Backup verified: 314 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.3.2_2026-11-02_0411).
- Merged develop into master (e3310737efd4ea485025d40cb266c3678b9451ab -> 8373df6957a374ef46032e50af41d78169222abd).
- npm ci: ok
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 244366912 bytes, SHA-256 99E3755943B4429B786184BEA34A943EAE3DC824E07E0ECA272EAEDB8853D36F.
- Smoke start ok: the built app opened a window.
- git tag v1.3.2: ok
- git branch -f stable/1.3: ok
- git push: ok
- Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.3.2.exe Montage-Maker-Setup-1.3.2.exe.blockmap).
