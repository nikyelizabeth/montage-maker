# Release 1.6.1

**Release 1.6.1 STOPPED: git push failed (exit code 1).**

Time: 2026-11-04 02:53

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.6.1_2026-11-04_0249`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.1.exe`
SHA-256: `ACB7FB85D90A08B9783159318B5BBD2593448313F0F1584E4D193F3032D47EF1`

## Steps
- Preflight ok: master clean, develop at 1.6.1, stable app closed.
- Backup verified: 736 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.6.1_2026-11-04_0249).
- Merged develop into master (abd7e10872fb4e2c3a6d68981fd2c4a854d73e2c -> 5dd30700b3355642bd1905af21d15ba39b07e142).
- npm ci: ok
- npm test output: C:\Users\nickh\Projects\montage-maker-dev\planning\logs\npm-test-1.6.1-20261104-025012.log
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 244976387 bytes, SHA-256 ACB7FB85D90A08B9783159318B5BBD2593448313F0F1584E4D193F3032D47EF1.
- Smoke start ok: the built app opened a window.
- git tag v1.6.1: ok
- git branch -f stable/1.6: ok
- STOPPED: git push failed (exit code 1).
- master restored to abd7e10872fb4e2c3a6d68981fd2c4a854d73e2c; local tag and stable branch undone. Nothing was pushed.
