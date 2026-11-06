# Releasing

Current owner policy (2026-11-06): the manual publication instructions below are historical and superseded. Use the QA-gated planning/release-auto.ps1 workflow described in DEVELOPER-GUIDE.md and the current CODEX-HANDOFF. Never tag, push, upload or run dist:stable manually from the development worktree. Preserve the older notes for traceability only.

Releases are published by hand to the public repository `nikyelizabeth/montage-maker-releases` (installers and notes only; no source, no token in the app). The app's updater (spec 31) reads that repository's releases.

## Rules
- Build stable only from `master` in the main checkout, per the usual release steps in HANDOFF. Never `dist:stable` from the development worktree.
- **Nothing is uploaded by the build.** `scripts/dist.mjs` runs `electron-builder --publish never` and removes `GH_TOKEN` from the build's environment. Upload only happens if you pass `--upload` *and* `GH_TOKEN` is set in your own shell. Never put a token in a file, in `package.json`, or in a commit.
- Stable versions are plain (`1.3.0`) and publish to the `latest` channel; development/preview builds use `x.y.z-preview.N`, are published as prereleases and follow the `preview` channel. Each channel ignores the other's releases.

## Build
`npm run dist:stable` (in the stable checkout) writes to `dist\`:
- `Montage-Maker-Setup-<version>.exe` — the installer. The name has no spaces on purpose: `latest.yml` refers to it by that name, and GitHub would rename a file with spaces on upload.
- `Montage-Maker-Setup-<version>.exe.blockmap`
- `latest.yml` — version, file name, size and **sha512** of the installer. The app verifies every download against this and discards a mismatch.
(The zip is also built; it is not part of updates.) A development package (`npm run dist`) writes `preview.yml` into `dist-dev\` instead.

## Publish (web UI)
1. On GitHub, `montage-maker-releases` → Releases → Draft a new release.
2. Tag `v<version>` (e.g. `v1.3.0`); title `Montage Maker <version>`; write the notes (plain text; they are shown in the app's About and updates dialog).
3. Attach exactly: the installer, its `.blockmap`, and `latest.yml`. Publish the release (not a draft; for a preview, tick "pre-release").

## Publish (gh)
```
gh release create v1.3.0 "dist/Montage-Maker-Setup-1.3.0.exe" "dist/Montage-Maker-Setup-1.3.0.exe.blockmap" dist/latest.yml --repo nikyelizabeth/montage-maker-releases --title "Montage Maker 1.3.0" --notes-file release-notes.md
```
Add `--prerelease` for a preview. This uses your own `gh auth` login.

## Before announcing
- Try it from an older install: Check for updates → Download → Restart to install. Projects, Library, keys and settings must be intact (the installer keeps app data; `deleteAppDataOnUninstall` stays `false`), and migrations run on first start as usual.
- Restart is refused while a job runs, the Library is busy, or the open project has unsaved changes.
- Builds are unsigned: Windows SmartScreen may warn. The checksum plus the HTTPS release source is what protects the download until signing (before the commercial release).
