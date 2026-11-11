# CODEX-REPORT: DAW-ASIO1-plan-and-opt-in-build

Agent: claude-opus
Result: done

Journey status: unchanged. The default native build still has ASIO off, and no UI changed.

What: I wrote the ASIO integration spec (docs/spec/2026-11-09-asio-integration.md) and added the internal opt-in ASIO build. ASIO turns on only with env `MM_ENABLE_ASIO=1` + `MM_ASIO_SDK_DIR` (or the CMake args), and uses the owner's external SDK. Every other build gets an explicit OFF, and CMakeLists has no literal enable text, so the release-auto check still passes. A guard test checks that no SDK file is tracked.

Tests:
- asioBuildConfig: 6/6.
- typecheck: clean.
- Native builds: the default build is ok (ASIO off). The opt-in build compiles mm-audio-service.exe with the owner's SDK. A missing SDK stops the build with FATAL_ERROR.
- Full npm test: 3702 tests, 3699 pass, 0 fail, 3 skipped.
- npm run build: ok. MAP regenerated.

Details, decisions and follow-ups: planning/reports/DAW-ASIO1-plan-and-opt-in-build.md
