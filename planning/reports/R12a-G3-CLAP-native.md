# R12a-G3-CLAP-native — report
Agent: claude-opus
Date: 2026-11-14 (fifth session)
Result: waiting

## Journey status
No journey change (CLAP hosting stays dark; build wiring only).

## What happened
- The task's blocking dependency is the owner action "download the CLAP 1.x SDK into `artifacts/clap-sdk/`".
- Sessions 1-4: Glob `artifacts/clap-sdk/**`, `artifacts/*clap*/**`, `artifacts/**/clap*` → "No files found" each time. No code changed.
- Session 5 (re-checked): Glob `artifacts/clap*/**` → "No files found"; Glob `artifacts/**/clap.h` → "No files found"; `git ls-files --others --ignored --exclude-standard -- "*clap*"` → only `planning/research/recognition/models/clap-htsat-unfused.md` (unrelated audio model). Grep `clap_version_is_compatible` over the repo → no files (JUCE does not vendor CLAP headers here).
- Instead of a sixth empty stop, did the one SDK-independent part of checkpoint 1 (rule: never repeat a waiting stop without taking the next safe in-scope step):
  - New `native/audio-service/cmake/clap-sdk.cmake`: `MM_ENABLE_CLAP` option (OFF = CLAP dark), `MM_CLAP_SDK_DIR` cache path defaulting to `<repo>/artifacts/clap-sdk/include`, fail-closed FATAL_ERROR when `clap/clap.h`/`clap/version.h` or `DOWNLOADED.txt` is missing, version pin read from `clap/version.h` (CLAP 1.x, >= 1.2.0), `mm_clap_configure(target)` adds the SDK include (SYSTEM) and `MM_CLAP=0|1`.
  - `native/audio-service/CMakeLists.txt`: include it and call `mm_clap_configure` for `mm_plugin_scanner` and `mm_plugin_host` (CLAP SDK include only, per Owns).
- Codex decision: `MM_ENABLE_CLAP` defaults OFF, so today's build and every release build are unchanged; checkpoint 1 flips the default (or `scripts/build-native.mjs` passes it) once the scanner CLAP code exists and the SDK is present. Not done: scanner/host CLAP code (needs the real headers; no hand-written ABI), TS `*.clap` discovery (stays dark, else real CLAPs get quarantined `crash` before the native path exists), notices/DEPENDENCIES rows (would claim shipping something not shipped).

## Commits
- see CODEX-LOG line for this session (cmake wiring commit).

## Tests
- `npm run build:native` (default, CLAP OFF): configure + build succeeded; mm-plugin-scanner.exe and mm-plugin-host.exe rebuilt.
- `cmake -S native/audio-service -B %TEMP%/mm-clap-cfg -DMM_ENABLE_CLAP=ON`: exit 1 as intended — "CMake Error at cmake/clap-sdk.cmake:20 (message): MM_ENABLE_CLAP: CLAP SDK not found. Expected C:/Users/nickh/Projects/montage-maker-dev/artifacts/clap-sdk/include/clap/clap.h. Download a CLAP 1.x release ... -- Configuring incomplete, errors occurred!"
- `npm run test:native`: tests 121, pass 119, fail 0, cancelled 0, skipped 2.
- No TS change, so typecheck/unit tests not affected.

## Waiting on
Owner/manager: download the latest CLAP 1.x release source (MIT, headers only) from https://github.com/free-audio/clap/releases into `artifacts/clap-sdk/` so `artifacts/clap-sdk/include/clap/clap.h` exists, and write `artifacts/clap-sdk/DOWNLOADED.txt` with tag + archive sha256. Nothing else in this task can progress without it; please keep the task in queue-hold until the download lands.

## Manager: delete
- `%TEMP%/mm-clap-cfg` (scratch CMake configure folder, outside the repo).

## Notes
- `git status` on entry was not clean (many modified planning/ files and screenshots from other lanes/runner); not touched, not committed.
