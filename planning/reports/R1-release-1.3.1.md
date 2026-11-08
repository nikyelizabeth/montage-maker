# Release 1.3.1

**Release 1.3.1 done (tagged and pushed); publishing still to do - see the result file**

Time: 2026-11-02 03:37

Backup of the stable data: `C:\Users\nickh\Montage Maker Backups\pre-1.3.1_2026-11-02_0334`
Installer: `C:\Users\nickh\Projects\montage-maker\dist\Montage-Maker-Setup-1.3.1.exe`
SHA-256: `B447F9B5265D9A126CF4D6F5C2508B5424DC47D50200E32FD78FF6D37AD1CC65`

Publishing: NOT PUBLISHED: the GitHub CLI (gh) is not installed. Create the release by hand in nikyelizabeth/montage-maker-releases (tag v1.3.1; attach dist\Montage-Maker-Setup-1.3.1.exe, its .blockmap and dist\latest.yml; notes from docs\RELEASE-1.3.1.md).

## Steps
- Preflight ok: master clean, develop at 1.3.1, stable app closed.
- Backup verified: 311 files, SHA256SUMS written (C:\Users\nickh\Montage Maker Backups\pre-1.3.1_2026-11-02_0334).
- Merged develop into master (e9daa33783cdbe648ab9622df1949b4e32c2c898 -> e3310737efd4ea485025d40cb266c3678b9451ab).
- npm ci: ok
- npm test: ok
- npm run typecheck: ok
- npm run dist:stable: ok
- Build outputs ok: installer 244363933 bytes, SHA-256 B447F9B5265D9A126CF4D6F5C2508B5424DC47D50200E32FD78FF6D37AD1CC65.
- Smoke start ok: the built app opened a window.
- git tag v1.3.1: ok
- git branch -f stable/1.3: ok
- git push: ok
- Publishing: NOT PUBLISHED: the GitHub CLI (gh) is not installed. Create the release by hand in nikyelizabeth/montage-maker-releases (tag v1.3.1; attach dist\Montage-Maker-Setup-1.3.1.exe, its .blockmap and dist\latest.yml; notes from docs\RELEASE-1.3.1.md).
