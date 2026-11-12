## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (1.6.11 platform: PQ5-linux-ffmpeg-build-and-first-run cp1)
Done: cp1 (linux flag filter in profiles.mjs, scripts/ffmpeg/linux-build.sh written, unit test linuxPackaging 8/8, typecheck ok). linux-build.sh itself NOT executed.
Next action: run cp1b/cp2-cp5 in a Linux/WSL environment (`wsl` was refused in the unattended session) or via the dispatch workflow.
Failing: none (wsl refused: environment, not a failure)
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: PQ5-linux-ffmpeg-build-and-first-run
Release: 1.6.11
Lane: A
Size: medium
Depends: PQ5-linux-first-ci-run
Owns: scripts/ffmpeg/linux-build.sh, scripts/ffmpeg/profiles.mjs, scripts/ffmpeg/versions.json (linux flags only), .github/workflows/release-platforms.yml, scripts/build-linux-wsl.ps1, native/audio-service/CMakeLists.txt, scripts/build-native.mjs, build/linux/, docs/LINUX-BETA.md, docs/legal/FFMPEG-COMPLIANCE.md, test/linuxPackaging.test.ts
Must-not-touch: planning/release-auto.ps1, planning/watch-tasks.ps1, Windows packaging (build.win, build.nsis), scripts/ffmpeg/msys2-build.sh

## Goal
Remainder of PQ5-linux-first-ci-run (cp3a and cp3b are done and committed: packaged check requires self-built Linux ffmpeg/ffprobe, workflow is dispatch-only and targets the releases repo). Still missing: a Linux FFmpeg self-build, and the first real Linux build/run.

## Checkpoints
1. `scripts/ffmpeg/linux-build.sh`: Linux counterpart of msys2-build.sh using the same pinned sources (versions.json) and the same corresponding-source archive; output `vendor/ffmpeg-linux/{ffmpeg,ffprobe}`; configure flags come from `profiles.mjs flags <profile> linux` (versions.json configureFlags are Windows-specific: d3d11va/dxva2/amf/qsv must be filtered for linux; vaapi may be added). Done when: a unit test asserts `configureFlagsFor('private','linux')` contains no d3d11va/dxva2/amf/schannel/mingw flags and keeps `--extra-version=montage-mirage`; and (on Linux/WSL) `vendor/ffmpeg-linux/ffmpeg -version` contains montage-mirage.
2. Run `scripts/build-linux-wsl.ps1` or the dispatch workflow: AppImage + deb + latest-linux.yml, `npm run ci:packaged-service -- linux dist/linux-unpacked/resources` prints ok (original cp1).
3. Fix JUCE/CMake Linux problems; mm-audio-service and plain C++ tests build and pass on Linux (original cp2).
4. `dpkg -c` lists /usr/share/mime/packages/montage-maker-project.xml (original cp4).
5. electron-updater picks latest-linux.yml for an AppImage via a local generic feed (original cp5).
6. xvfb launch smoke green in CI: waiting on GitHub Actions enablement (owner decision); record as waiting, not failed.

## Manager decisions
- Linux plugin scanning/hosting stays out; Linux (beta), unsigned, x64 only.
- Owner credential item: secret RELEASES_REPO_TOKEN (contents:write on the private releases repo only) is added by the owner; never create or store it.
- Checkpoints 1b-5 need a Linux/WSL environment; if `wsl` is refused in an unattended session, finish checkpoint 1 (flags + test + script written) and report the rest as blocked on environment, not failed.
- Commit rule: "1.6.11 platform: <Id> ..." plus `(Claude)`; full npm test + build before the last commit.
