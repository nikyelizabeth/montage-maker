# Task

Status: queued
Model: sonnet
Agents: claude
Id: FIX-package-drop-unused-ffmpeg-fallbacks
Release: 1.6.11
Lane: A
Size: small
Depends: none
Owns: package.json (build.asarUnpack / build.files exclusions only), scripts/audit-release.mjs (one new check), src/shared/notices.ts (ffmpeg-static/ffprobe-static rows), docs/legal/SBOM.md + SBOM.json (regenerate), docs/codec-evidence/*.txt (refresh), test/ (packaging-config test), planning/reports
Must-not-touch: src/main/ffmpeg.ts resolution order (dev fallback must keep working), export defaults, the FFmpeg build script, release-auto.ps1

# Goal
Finding F1 of RESEARCH-codec-alternatives-feasibility (docs/legal/CODEC-ALTERNATIVES.md §1, evidence planning/reports/codec-audit.md):
every packaged Windows build still contains `resources/app.asar.unpacked/node_modules/ffmpeg-static/ffmpeg.exe`
(gyan 6.1.1 essentials, 82.8 MB, with Media Foundation encoders) and `ffprobe-static/bin/win32/{x64,ia32}/ffprobe.exe`
(FFmpeg 4.0.2, provenance unknown, 108 MB) through `build.asarUnpack`. The packaged app never runs them (it
resolves `resources/ffmpeg/*.exe` first). Stop distributing them.

# Checkpoints
1. Exclude the npm ffmpeg/ffprobe binaries from packaged builds (e.g. `build.files` negations
   `!node_modules/ffmpeg-static/*.exe`, `!node_modules/ffprobe-static/bin/**` and drop them from `asarUnpack`),
   keeping the JS stubs so `import 'ffmpeg-static'` still resolves. Dev runs keep the fallback.
   Done when: `npm run build` + an unpacked `electron-builder --dir` build has no `ffmpeg-static/*.exe` or
   `ffprobe-static/bin` under `dist/win-unpacked`, and `npm run codec:audit` shows them "present: no".
2. Packaged-build guard: if `resources/ffmpeg/ffmpeg.exe` is missing in a packaged app, fail with a clear
   error instead of silently falling back (fallback stays for dev, `!app.isPackaged`).
   Done when: a unit test covers the packaged/dev branches of the resolver (pure function extracted if needed).
3. `npm run audit:release` fails if any `ffmpeg-static`/`ffprobe-static` executable is in the dist tree.
   Done when: the check is covered by a small test with a fake dist folder.
4. Regenerate SBOM (`npm run sbom`) and refresh `docs/codec-evidence/*.txt` from the self-built binary;
   update the two notices rows ("not shipped in packaged builds").
   Done when: SBOM no longer lists the gyan/4.0.2 binaries as packaged; typecheck + relevant tests + full
   `npm test` + `npm run build` pass (last commit).

# Manager decisions (made by claude-opus in 3514e)
- Keep the npm packages as devDependencies-style fallbacks for development; only the packaged copies go.
- No change to which binary the packaged app runs; no export default change.
- Note for lane B (FFmpeg build owner), not this task: the shipped configure line embeds
  `/c/Users/nickh/Projects/montage-maker-laneb/...` (finding F3).
