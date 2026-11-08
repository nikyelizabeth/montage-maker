# Release 1.6.4

**Release 1.6.4 done and published**

Time: 2026-11-04 14:49

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.6.4_2026-11-04_1445`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.4.exe`
SHA-256: `8E8AE69F554467C35945823F3DC5E0407B9BA2B973EFACA9F5F569EB8B791B90`

Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.4.exe Montage-Maker-Setup-1.6.4.exe.blockmap).

## Steps
- Preflight ok: master clean, develop at 1.6.4, stable app closed.
- Backup verified: 751 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.6.4_2026-11-04_1445).
- Merged develop into master (afa623847ad53605c1a4c0cd23b85bb4ae9bd495 -> a4613e7ef1bd31587df11f2b2649198faf71f494).
- npm ci: ok
- npm test output: C:\Users\nickh\Projects\montage-maker-dev\planning\logs\npm-test-1.6.4-20261104-144535.log
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 245123100 bytes, SHA-256 8E8AE69F554467C35945823F3DC5E0407B9BA2B973EFACA9F5F569EB8B791B90.
- Smoke start ok: the built app opened a window.
- git tag v1.6.4: ok
- git branch -f stable/1.6: ok
-   push: To https://github.com/nikyelizabeth/montage-maker.git
-   push:  	refs/heads/develop:refs/heads/develop	c985e09..e9c4eca
-   push:  	refs/heads/master:refs/heads/master	afa6238..a4613e7
-   push:  	refs/heads/stable/1.6:refs/heads/stable/1.6	afa6238..a4613e7
-   push: *	refs/tags/v1.6.4:refs/tags/v1.6.4	[new tag]
-   push: Done
- git push: ok
- Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.4.exe Montage-Maker-Setup-1.6.4.exe.blockmap).
