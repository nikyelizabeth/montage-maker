## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (PQ5-linux-first-ci-run cp3a+3b)
Done: 3a (checker requires ffmpeg/ffprobe with 'montage-mirage' on linux; build.linux.extraResources ships vendor/ffmpeg-linux; stub tests), 3b (workflow dispatch-only, explicit nikyelizabeth/montage-maker-releases, token RELEASES_REPO_TOKEN = owner credential, no draft publish; YAML test)
Next action: none here; remainder moved to queue/3553b-PQ5-linux-ffmpeg-build-and-first-run.md (Linux ffmpeg self-build, then Linux/WSL cps 1,2,4,5; cp3 waits on Actions enablement).
Failing: none (test/linuxPackaging.test.ts 7/7, typecheck ok)
Files in progress (uncommitted): none after commit

# Task

Status: done
Model: sonnet
Id: PQ5-linux-first-ci-run
Release: 1.6.11
Lane: A
Size: medium
Depends: PQ5-linux-package-publish
Owns: .github/workflows/release-platforms.yml, native/audio-service/CMakeLists.txt, scripts/build-native.mjs, scripts/build-linux-wsl.ps1, scripts/ci/check-packaged-service.mjs, build/linux/, docs/LINUX-BETA.md, package.json (build.linux, build.deb only)
Must-not-touch: planning/release-auto.ps1, planning/watch-tasks.ps1, Windows packaging (build.win, build.nsis)

## Goal
3553 wrote the Linux packaging config, workflow, WSL fallback and updater notice, but nothing was built on Linux (this machine is Windows without WSL results). Prove it and fix what breaks.
1. Run `scripts/build-linux-wsl.ps1` (if a WSL distro exists) or the workflow via workflow_dispatch (upload off). Done when: AppImage + deb + latest-linux.yml exist and `npm run ci:packaged-service -- linux dist/linux-unpacked/resources` prints ok.
2. Fix JUCE/CMake problems on Linux (Main.cpp, RtThread.h, Sandbox.h, CrashHandler.h are `_WIN32`-guarded but never compiled on Linux; the audio pipe transport may need a Unix socket path). Done when `mm-audio-service` and the plain C++ tests (mm-dsp-test, mm-rec-test, mm-sampler-test, mm-midi-test, mm-rt-test) build and pass on Linux.
3. xvfb launch smoke green in CI. Done when the ubuntu job in ci.yml and the linux job both pass. Status: waiting on GitHub Actions enablement (owner decision); do the local/WSL parts first and record this checkpoint as waiting, not failed.
3a. Linux FFmpeg/ffprobe: self-built from scripts/ffmpeg with the same pinned source + corresponding-source archive (owner option A), added to build.linux.extraResources. Done when: `npm run ci:packaged-service -- linux dist/linux-unpacked/resources` fails when ffmpeg/ffprobe are missing or `ffmpeg -version` lacks "montage-mirage" (test with a stub resources folder for both failures), and passes when both are present.
3b. Release workflow target: release-platforms.yml targets nikyelizabeth/montage-maker-releases explicitly (workflow_dispatch input; the source-repo `release: published` trigger never fires for release-auto releases). The token for that repo is an owner credential item (list it in the report, never create or store one). The workflow never publishes a draft. Done when: a workflow lint/test (e.g. a test that parses the YAML) asserts the explicit repo, the dispatch trigger, and that no step publishes a draft release.
4. Confirm the deb detection (`/opt/Montage Maker/` execPath) and the MIME xml install on a real deb (`dpkg -c`). Done when `dpkg -c` lists /usr/share/mime/packages/montage-maker-project.xml.
5. Confirm electron-updater picks `latest-linux.yml` for an AppImage (generic feed test with a local server). Done when a test or logged manual run shows the AppImage downloading from latest-linux.yml.

## Manager decisions
- Note (REVIEW-1.6.10): planning/reports/PQ5-linux-package-publish.md line 11 ("ffmpeg-static provides ffmpeg") is wrong; package.json:100-102 excludes it. The old report is left unchanged; checkpoint 3a replaces it.
- Linux plugin scanning/hosting stays out (Windows-only targets); listed as a limitation in docs/LINUX-BETA.md.
- test:native JS wrappers look for .exe names: the workflow runs the C++ test binaries directly instead. Porting those wrappers is optional.
- Ships as "Linux (beta)", unsigned, x64 only; arm64 needs an owner decision on runner cost.
- Commit rule: "1.6.10 platform: <Id> ..." plus `(Claude)`; full npm test + build before the last commit.
