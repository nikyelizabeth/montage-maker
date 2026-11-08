# Release 1.6.1

**Release 1.6.1 done and published**

Time: 2026-11-04 03:45

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.6.1_2026-11-04_0340`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.1.exe`
SHA-256: `D0410178ECAE0D5B1DCDB1081E8C7693CB0BE8C44D6470C593AB1FF8504B3FB8`

Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.1.exe Montage-Maker-Setup-1.6.1.exe.blockmap).

## Steps
- Releasing pinned commit 38aa31d607bb19ffaf2fab5175a9ee80612bf9d7 (from C:\Users\nickh\Projects\montage-maker-dev\planning\release-ref-1.6.1.txt), not the develop tip.
- Preflight ok: master clean, develop at 1.6.1, stable app closed.
- Backup verified: 736 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.6.1_2026-11-04_0340).
- Merged develop into master (abd7e10872fb4e2c3a6d68981fd2c4a854d73e2c -> d14f98349e72fccb16130a676afd9aba3bac1f64).
- npm ci: ok
- npm test output: C:\Users\nickh\Projects\montage-maker-dev\planning\logs\npm-test-1.6.1-20261104-034114.log
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 244976387 bytes, SHA-256 D0410178ECAE0D5B1DCDB1081E8C7693CB0BE8C44D6470C593AB1FF8504B3FB8.
- Smoke start ok: the built app opened a window.
- git tag v1.6.1: ok
- git branch -f stable/1.6: ok
-   push: To https://github.com/nikyelizabeth/montage-maker.git
-   push:  	refs/heads/develop:refs/heads/develop	9bf9e2f..e17efce
-   push:  	refs/heads/master:refs/heads/master	abd7e10..d14f983
-   push:  	refs/heads/stable/1.6:refs/heads/stable/1.6	abd7e10..d14f983
-   push: *	refs/tags/v1.6.1:refs/tags/v1.6.1	[new tag]
-   push: Done
- git push: ok
- Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.1.exe Montage-Maker-Setup-1.6.1.exe.blockmap).
