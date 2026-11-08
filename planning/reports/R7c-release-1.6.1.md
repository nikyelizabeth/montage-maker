# Release 1.6.1

**Release 1.6.1 STOPPED: git push failed (exit code 1); output in C:\Users\nickh\Projects\montage-maker-dev\planning\logs\git-push-1.6.1-20261104-025700.log.**

Time: 2026-11-04 02:57

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.6.1_2026-11-04_0253`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.6.1.exe`
SHA-256: `EB1483EC531E98C930C7DA663CEDABA58563A400AEA9A1E8538033E8AC162964`

## Steps
- Preflight ok: master clean, develop at 1.6.1, stable app closed.
- Backup verified: 736 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.6.1_2026-11-04_0253).
- Merged develop into master (abd7e10872fb4e2c3a6d68981fd2c4a854d73e2c -> da97f9ae9c466d042ac7efae54d4a1bdd6f0eca8).
- npm ci: ok
- npm test output: C:\Users\nickh\Projects\montage-maker-dev\planning\logs\npm-test-1.6.1-20261104-025413.log
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 244976469 bytes, SHA-256 EB1483EC531E98C930C7DA663CEDABA58563A400AEA9A1E8538033E8AC162964.
- Smoke start ok: the built app opened a window.
- git tag v1.6.1: ok
- git branch -f stable/1.6: ok
-   push: remote: fatal error in commit_refs_rules        
-   push: error: failed to push some refs to 'https://github.com/nikyelizabeth/montage-maker.git'
-   push: To https://github.com/nikyelizabeth/montage-maker.git
-   push: !	refs/heads/develop:refs/heads/develop	[remote rejected] (fatal error in commit_refs_rules
-   push: )
-   push: !	refs/heads/master:refs/heads/master	[remote rejected] (fatal error in commit_refs_rules
-   push: )
-   push: !	refs/heads/stable/1.6:refs/heads/stable/1.6	[remote rejected] (fatal error in commit_refs_rules
-   push: )
-   push: !	refs/tags/v1.6.1:refs/tags/v1.6.1	[remote rejected] (fatal error in commit_refs_rules
-   push: )
-   push: Done
- STOPPED: git push failed (exit code 1); output in C:\Users\nickh\Projects\montage-maker-dev\planning\logs\git-push-1.6.1-20261104-025700.log.
- master restored to abd7e10872fb4e2c3a6d68981fd2c4a854d73e2c; local tag and stable branch undone. Nothing was pushed.
