# Release 1.6.3

**Release 1.6.3 done and published**

Time: 2026-11-04 13:23

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.6.3_2026-11-04_1319`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.3.exe`
SHA-256: `BABB1F6E3BA0C7BC8F9270E65D2DFA87A60B8404492755083AB9DC1CF2CD1F38`

Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.3.exe Montage-Maker-Setup-1.6.3.exe.blockmap).

## Steps
- Preflight ok: master clean, develop at 1.6.3, stable app closed.
- Backup verified: 751 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.6.3_2026-11-04_1319).
- Merged develop into master (4eb1c24a8b8325f141446e7f0577bea06fa06af0 -> afa623847ad53605c1a4c0cd23b85bb4ae9bd495).
- npm ci: ok
- npm test output: C:\Users\nickh\Projects\montage-maker-dev\planning\logs\npm-test-1.6.3-20261104-131919.log
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 245101557 bytes, SHA-256 BABB1F6E3BA0C7BC8F9270E65D2DFA87A60B8404492755083AB9DC1CF2CD1F38.
- Smoke start ok: the built app opened a window.
- git tag v1.6.3: ok
- git branch -f stable/1.6: ok
-   push: To https://github.com/nikyelizabeth/montage-maker.git
-   push:  	refs/heads/develop:refs/heads/develop	e4c7aa2..c985e09
-   push:  	refs/heads/master:refs/heads/master	4eb1c24..afa6238
-   push:  	refs/heads/stable/1.6:refs/heads/stable/1.6	4eb1c24..afa6238
-   push: *	refs/tags/v1.6.3:refs/tags/v1.6.3	[new tag]
-   push: Done
- git push: ok
- Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.3.exe Montage-Maker-Setup-1.6.3.exe.blockmap).
