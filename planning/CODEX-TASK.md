## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) DAW-ASIO1 spec + opt-in ASIO build
Done: 1 spec, 2 opt-in build + guard test, 3 UI string kept; full npm test, build, MAP
Next action: none (task done; 3513 already queued)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-ASIO1-plan-and-opt-in-build
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: medium
Depends: none
Owns: native/audio-service/CMakeLists.txt (ASIO option only), scripts/build-native.mjs (env pass-through), docs/spec/2026-11-09-asio-integration.md (new), .gitignore, tests (build-config guard), planning/reports
Must-not-touch: WASAPI paths (must keep working), release-auto.ps1, any public build/publish step

# Goal
Owner 2026-11-09 12:57: signed+submitted the Steinberg ASIO SDK 2.3.4 PROPRIETARY agreement; awaiting countersignature (planning/legal/ASIO-STATUS.md, CURRENT-RULES). Internal ASIO integration is allowed; NO public distribution of an ASIO-enabled build until planning/legal/ASIO-EXECUTED exists.
1. Spec (docs/spec/2026-11-09-asio-integration.md): JUCE ASIO configuration, device-type selection model (ASIO vs WASAPI shared/exclusive), buffer-size/sample-rate negotiation with the driver, channel mapping, latency reporting (driver input/output latency + measured round trip), clock/sample-rate change and driver reset handling, driver control panel, multi-client limits, failure fallback to WASAPI, test plan + driver compatibility matrix (null/ASIO4ALL/FlexASIO if installed, vendor drivers when the owner has them).
2. Opt-in build: CMake option MM_ENABLE_ASIO (default OFF) â†’ JUCE_ASIO=1 only when env MM_ENABLE_ASIO=1 AND MM_ASIO_SDK_DIR (owner's SDK: native\third_party\ASIO-SDK_2.3.4_2025-10-15\ASIOSDK (common = ...\ASIOSDK\common) inside montage-maker-dev, git-ignored (manager added the .gitignore rule 2026-11-09; never commit it)) points to the SDK's `common` folder. JUCE_ASIO stays 0 otherwise (default and release). The SDK is never copied into the repo; add a .gitignore guard for asiosdk*/ and a unit test that fails if any ASIO SDK header (asio.h, iasiodrv.h, asio.cpp) is tracked. If MM_ASIO_SDK_DIR is not set on this PC, note it in the report as "Manager: owner to provide SDK path" and finish the rest.
3. Keep the UI string "ASIO: not available in this build" for builds without ASIO.
Done: default build unchanged (JUCE_ASIO=0), opt-in build compiles when the SDK path exists, tests, report. Queue 3513 only if missing.

## Platform fit
- Reuses: JUCE AudioDeviceManager, existing device-setup dialog
- Registers: none
- Specialised: Windows only
- Tests: build-config guard test, SDK-not-committed test, native build both ways if SDK present
- New shared pattern?: no
- Workflow: audio device setup
- Priority tier: Secondary (Settings â€º Audio)
- Map: none
- Deviations from the board: none

## Manager note (2026-11-09 13:06)
SDK is at native\third_party\ASIO-SDK_2.3.4_2025-10-15\ASIOSDK (verified by manager: common\asio.h, iasiodrv.h, host\asiodrivers.*, Usage Guidelines PDF, Logo Artwork). .gitignore now has `native/third_party/ASIO-SDK*/` â€” FIRST run `git check-ignore -v native/third_party/ASIO-SDK_2.3.4_2025-10-15/ASIOSDK/common/asio.h` and `git status --porcelain native/third_party` and confirm nothing under it is tracked or staged. The folder also holds the owner's signed agreement PDF ("Steinberg ASIO Licensing Agreement(2) (1).pdf"): never open, quote, copy or commit it.
