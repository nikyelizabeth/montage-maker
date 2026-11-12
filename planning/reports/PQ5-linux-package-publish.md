# PQ5-linux-package-publish

Agent: Claude
Result: partial

## What / why
Linux packaging for 1.6.10 (PQ-5), as config + CI + updater behaviour. Nothing could be built or run on Linux here (Windows host), so those parts are written but UNVERIFIED; the remainder is queued as `planning/queue/3553a-PQ5-linux-first-ci-run.md`.

Touched modules: packaging config (`package.json` build), `src/shared/updates.ts`, `src/main/updateCheck.ts`, `src/main/updates.ts`, `UpdateNotice.tsx`, `UpdatesDialog.tsx`, `native/audio-service/CMakeLists.txt`, `scripts/build-native.mjs`, new `scripts/ci/check-packaged-service.mjs`, `scripts/build-linux-wsl.ps1`, `.github/workflows/release-platforms.yml`, `build/linux/montage-maker-project.xml`, `docs/LINUX-BETA.md`.

1. electron-builder: `linux` targets AppImage + deb (x64), desktop entry keys, mimeTypes, `deb.depends`, MIME xml (`*.montage.json`) installed by the deb via fpm; appId/productName unchanged. Windows-only `extraResources` (the `.exe` files and the Windows `vendor/ffmpeg`) moved from top level into `build.win` (no change for Windows packaging); Linux ships `mm-audio-service` only (ffmpeg-static from npm provides ffmpeg).
2. CMake: Linux ALSA + JACK flags and thread/dl libs; JACK loaded at run time; PipeWire via ALSA/JACK layers (documented). `build-native.mjs` passes `CMAKE_BUILD_TYPE=Release` off Windows so output lands in `build/Release`. New platform-aware check `npm run ci:packaged-service -- <win32|linux> <resourcesDir>` (release-auto.ps1 untouched).
3. Updates: `installKind()` / `updateNoticeOnly()`; AppImage uses electron-updater (`latest-linux.yml` is its default Linux feed file); a `.deb` (execPath under `/opt/Montage Maker/`) or unpacked build is notice-only: checker refuses download, view has `noticeOnly`, the notice and dialog show "Open Download Page" (existing `openReleases` IPC).
4. Workflow `release-platforms.yml`: on release "published" builds Linux (typecheck, build, npm test, native build, device-free C++ tests, xvfb launch smoke, package, packaged-service check) and uploads AppImage/deb/latest-linux.yml to the SAME release with `gh release upload`; workflow_dispatch is a dry run unless `upload` is ticked; a failing step means no upload. macOS job is added by 3554.
5. `scripts/build-linux-wsl.ps1` fallback (builds in the WSL home, copies to `dist-linux/`).
6. `docs/LINUX-BETA.md`: "Linux (beta)" text and honest limitation list.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/linuxPackaging.test.ts test/updates.test.ts test/updateInstall.test.ts test/updateDataSafety.test.ts test/brand.test.ts`: 62 pass, 0 fail.
- `npm run typecheck`: clean.
- `npm test` (full): tests 3332, pass 3331, fail 0, skipped 1. (Earlier runs caught two UI ratchet growths in UpdateNotice/UpdatesDialog; fixed by sharing one handler.)
- `npm run build`: built OK. `npm run docs:map` regenerated MAP.md.

## Not verified
- Any Linux build/run: CMake/JUCE compile, electron-builder AppImage/deb, xvfb smoke, workflow YAML on GitHub, fpm MIME file, deb `/opt` detection, AppImage update from latest-linux.yml. All in follow-up 3553a.
- No in-app harness screenshot of the notice-only button (state only occurs on a deb; unit test covers the checker).

## Deviations / decisions
- No custom deb afterInstall (it would replace electron-builder's chrome-sandbox/alternatives script); detection by install path instead.
- No `fileAssociations` (it would also change the Windows installer; project files are `*.montage.json`, not a unique extension).
- `test:native` wrappers only look for `.exe` names, so the workflow runs the C++ test binaries directly.
- arm64 not built (runner cost/availability: needs owner). Nothing costs money.

Follow-up: planning/queue/3553a-PQ5-linux-first-ci-run.md
