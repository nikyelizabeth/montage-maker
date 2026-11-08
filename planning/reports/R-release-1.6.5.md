# Release 1.6.5

**Release 1.6.5 done and published**

Time: 2026-11-04 22:32

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.6.5_2026-11-04_2227`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.5.exe`
SHA-256: `F78FAA60A2D5CA57F815E837D374965B40B3A8A2FA8F4FB0F08A2AAD62318CFB`

Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.5.exe Montage-Maker-Setup-1.6.5.exe.blockmap).

## Steps
- Preflight ok: master clean, develop at 1.6.5, stable app closed.
- Backup verified: 751 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.6.5_2026-11-04_2227).
- Merged develop into master (a4613e7ef1bd31587df11f2b2649198faf71f494 -> 0d9836650629be57c69802e7ec037972ced02bd0).
- npm ci: ok
- npm test output: C:\Users\nickh\Projects\montage-maker-dev\planning\logs\npm-test-1.6.5-20261104-222801.log
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 245718544 bytes, SHA-256 F78FAA60A2D5CA57F815E837D374965B40B3A8A2FA8F4FB0F08A2AAD62318CFB.
- Smoke start ok: the built app opened a window.
- git tag v1.6.5: ok
- git branch -f stable/1.6: ok
-   push: To https://github.com/nikyelizabeth/montage-maker.git
-   push:  	refs/heads/develop:refs/heads/develop	e9c4eca..fe8c8e1
-   push:  	refs/heads/master:refs/heads/master	a4613e7..0d98366
-   push:  	refs/heads/stable/1.6:refs/heads/stable/1.6	a4613e7..0d98366
-   push: *	refs/tags/v1.6.5:refs/tags/v1.6.5	[new tag]
-   push: Done
- git push: ok
- Publishing: published to nikyelizabeth/montage-maker-releases (latest.yml Montage-Maker-Setup-1.6.5.exe Montage-Maker-Setup-1.6.5.exe.blockmap).
