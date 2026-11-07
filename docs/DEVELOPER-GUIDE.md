# Developer guide

Work in the development checkout on develop. Read CLAUDE.md/AGENTS.md, the current task/handoff, [MAP](MAP.md) and each touched module README. Product display name is Montage Mirage; existing app ids, storage paths, installer identities and encryption contexts remain unchanged. The development identity is separate from stable.

## Toolchain evidence (Windows x64, 2026-11-06)

| Component | Observed version / source |
|---|---|
| Node / npm |24.17.0 /11.13.0; actual version commands |
| Electron / TypeScript |45.1.0 /7.0.2 installed packages; Electron runtime queried in Node mode |
| CMake |4.4.5 (project minimum3.22); C++17 |
| Visual Studio / MSVC |VS installation17.8.34330.188; compiler19.38.33133.0 from configured compiler record; actual native build succeeds |
| JUCE |9.0.5 vendored under native/third_party/JUCE; licence obligations in THIRD-PARTY-AUDIO.md |
| FFmpeg |ffmpeg-static package5.3.0; actual executable6.1.1 essentials gyan.dev, GCC12.2.0; GPL/version3 build options observed |
| ffprobe-static |3.1.0 package; bundled executable is inspected separately for codec/licence review |

These are observed working versions, not invented minimums or guarantees. `npm run verify:dev` is a read-only cross-platform checker: package/runtime versions, CMake, JUCE and platform compiler presence; no install, account, user profile or environment-secret dump. Missing/failed probes print MISSING and exit1; cached compiler evidence is labelled. Actual build/tests remain required. Exact macOS Xcode/Clang and Linux GCC/system-library versions are **not verified on this machine**; use platform CI evidence before documenting a working matrix. Nothing is installed by agents to fill those gaps.

## Obtain and set up a checkout

Use an authorized repository URL from the owner or existing origin; clone into a separate development directory, select develop and retain vendored JUCE/source notices. Do not clone over or edit the main stable checkout. Git/submodule details depend on the actual source distribution; no nonexistent submodule command is assumed.

Install the reviewed Node/toolchain and dependencies only under the applicable owner/setup authorization. Standard reproducible dependency setup is `npm ci` from the checked-in lockfile; never replace it with an unreviewed major upgrade or dump tokens into config. The current guide task did not replay clean-clone/dependency installation, so clean-machine reproducibility remains explicitly unverified. `npm ci --ignore-scripts` is suitable for the narrow architecture-contracts CI job, not proof native/Electron binaries are ready for runtime tests.

Run `npm run verify:dev`, then typecheck/build/native build and tests below. If a native prerequisite is absent, report it; do not download a replacement toolchain or silently ship without audio.

## Build and checks (repository root)

| Command | Meaning / observed verification |
|---|---|
| `npm run verify:dev` |Read-only toolchain inspection;0 missing/failed on this PC |
| `npm run typecheck` |TypeScript noEmit; passed on this PC |
| `npm test` |All shared/main/model tests, including Node audio stub fixtures; actual count/log in task report; not native-engine proof |
| `node --import ./test/ts-hooks.mjs --test test/architectureScaffolding.test.ts` |Targeted boundary/map fixtures;3/3 passed |
| `npm run build` |Electron Vite builds main/preload/renderer into out; passed |
| `npm run build:native` |CMake builds audio service plus RT/DSP/recording/MIDI test binaries; passed |
| `npm run test:native` |Real service integration files listed in package.json; device contention must be investigated, not hidden |
| `npm run test:rt` |Deterministic callback/core binary and allocation guard; passed |
| `npm run lint:boundaries` |WARN-only direction/cycle diagnostics; baseline943 files/2warnings/7components/0unresolved at introduction |
| `npm run docs:map` / `npm run docs:map:check` |Regenerate and verify deterministic source-contract inventory; drift is a CI failure |

Additional native test files include audioRecordingNative, audioRenderNative, musicDrillsNative and rtSoak. Run the relevant file with the same `node --import ./test/ts-hooks.mjs --test` pattern; long soaks and physical hardware are task-specific. `npm run soak:rt` is a60s CPU/core soak, not a multichannel hardware capture certificate. Never quarantine encryption/recovery/recording-safety failures. Full release checks use the QA task, not this abbreviated guide table.

Native build normally uses installed CMake/MSVC. A narrowly recognized denied per-user SDK discovery error uses installed MSVC/Ninja through build-native.mjs; all targets must succeed before copying executables into build/Release. Do not edit SDK permissions, delete another user's caches or bypass a failed target. Linux/macOS native setup needs its platform evidence and system dependencies; this Windows script is not proof of parity.

## Run and debug safely

Use `planning/app/README.md` and its start/fresh/stop helpers for isolated app checks. Build first. The helpers put MONTAGE_USER_DATA under TEMP and bind DevTools to loopback; test hooks require an unpackaged app and isolated data. Never set a test instance to real stable/profile data. A locked old fixture is not permission to guess a PIN or delete it: start a fresh isolated folder.

Renderer: use the isolated window DevTools, inspect console/DOM/source maps and the actual shared command path. Main: attach a Node-compatible debugger only to the isolated development main process with a locally configured inspector; no public listener or credentials in launch config. Preload/IPC: trace shared request schema, sender guard and main lock/profile authorization; renderer visibility is not authorization. Native: attach Visual Studio to the isolated mm-audio-service child or debug headless RT tests; keep callback allocation/lock/I/O guards. Do not pause a real recording session or weaken pipe ACLs to attach a debugger.

The guide task checks toolchains/builds/tests; it does not claim a live-debugger attach or a clean-machine setup drill passed. Product UI and manual interaction checks remain the task's actual harness evidence.

## Package and release

`npm run dist` is the development-package command, producing dist-dev with the development app identity; dist.mjs uses publish-never unless explicitly passed an upload flag. This guide never recommends that flag. A package command can complete while native build warned and audio is unavailable; inspect packaged audio-service presence and logs. A successful package is not a release QA gate.

Stable publication is **only** the owner-authorized `planning/release-auto.ps1` flow. Before running it, the latest QA for the version must be Result: done with no critical/high open, and prep must be committed. The release task supplies the concrete version; invoke from planning with PowerShell, ExecutionPolicy Bypass and `-File .\release-auto.ps1 -Version <task version>`. Add PublishOnly only if that task explicitly says Mode: publish. Do not add SkipSmoke/SkipPublish or bypass checks. No manual tag, push, upload or stable dist.

The script preflights clean checkouts and safe app state, verifies a backup, merges develop in the main checkout, installs locked dependencies, tests/typechecks/builds, verifies packaged files including native audio, smoke-starts, tags/pushes/publishes and writes release-result/logs. Failure means inspect that result and fix on develop, re-QA if product code changed, then retry through the script. It alone touches stable. Historical RELEASING.md manual instructions are superseded by this policy and the current handoff.

No duplicate stable release is run to test this guide. The1.6.6 release-auto result already records successful backup/build/packaged binary/smoke/tag/push/publish. Current native integration/dev-package command outcomes are recorded in the guide task report, including failures. Signing/purchases/credentials are owner decisions and never fabricated.

## Recover a development environment

Start with read-only git status, verify:dev and actual logs; preserve unrelated work and fixture data. Confirm branch/cwd/Node/lockfile/toolchain before editing code. For map drift regenerate and inspect the diff; for boundary WARN classify existing debt rather than refactor everything. A missing runtime/package needs reviewed setup authorization, not an automatic installer.

Use only isolated copied fixtures for recovery. Preserve encrypted pre-migration data, keys and previous compatible app; test restore, not just backup creation. A newer unsupported project is not repaired by writing it with an older app. Rebuild the native target with existing toolchain before investigating protocol mismatch; do not substitute a stub and call it native success. A flaky-looking device test needs reproduced logs/serialized rerun and root cause; do not erase the initial failure.

If tools fail, record exact command/exit/output and the next safe step; never delete arbitrary TEMP/user paths or uninstall tooling. Follow INCIDENT-RUNBOOK for released risk. Questions involving licences, purchases, owner backup locations or production adoption gates remain needs owner while independent work continues.
