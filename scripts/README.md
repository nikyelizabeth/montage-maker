# scripts module contract

## Purpose and ownership

Deterministic development/build checks and artifact preparation. Ownership: Build/release tooling maintainers (role; no individual owner is inferred).

## Public interfaces and entry points

build-native.mjs; dist.mjs; check-boundaries.mjs; docs-map.mjs. Reuse existing module APIs; inspect relevant source comments/specs before substantial edits. Internal helpers are not automatic public extension APIs.

## Permitted and forbidden dependencies

Node/toolchain APIs and read-only product inventory; product runtime never imports build tools. Direction: pure core below adapters/security/services below studio UI; studios never bypass central project-state, security or media-access contracts. Current WARN diagnostics are debt evidence, not permission to add violations.

## Invariants and security

No implicit installs/purchases/publication; deterministic check output; never edit stable checkout manually; release-auto alone publishes. Any production data/engine replacement requires the applicable recorded owner gate; feature flags alone are insufficient. Existing recovery fallbacks stay until proven unnecessary.

## Tests and commands

npm run lint:boundaries; npm run docs:map:check; node --import ./test/ts-hooks.mjs --test test/architectureScaffolding.test.ts. Run proportional targeted checks while working, full checks requested by task/release gates, and regenerate/check docs/MAP.md after inventory content changes.

## Common failure modes and safe modification

Platform path/case issues, generated drift, unbounded traversal; test fixtures and check modes before changing shared files. Name touched modules/acceptance first; make a bounded change; preserve unknown data and originals; test actual failure/recovery cases; record actual output and remaining untested platforms. No unrelated refactoring or speculative framework.

## Gates and adoption

See docs/roadmap/ARCHITECTURE-TARGET-2026-11-06.md and the relevant ADR. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and capture/text/document gates are separate owner decisions. No manual push/tag/publication or stable-checkout edits; only the authorized release script releases.

## Script inventory

Every file in `scripts/`. "npm script" is the matching `package.json` entry (run as `npm run <name>`). Common rules for all of them: run only inside this worktree (`montage-maker-laneb`), never in the main checkout `..\montage-maker`, and never against the stable install or its data folders (`%APPDATA%\Montage Maker Stable`, `%LOCALAPPDATA%\Programs\Montage Maker`, `Videos\Montage Maker`, `C:\Users\nickh\Montage Maker Backups`). Tests and manual runs use isolated data under `%TEMP%`.

| File | Purpose | How to run | Inputs / outputs | Hardware, FFmpeg, network |
|---|---|---|---|---|
| `build-native.mjs` | Builds `native/audio-service` (JUCE) with CMake and the installed MSVC. Falls back to MSVC + Ninja when per-user SDK discovery is restricted. | npm script `build:native` (`node scripts/build-native.mjs`) | Reads `native/audio-service` sources and `native/third_party/JUCE`. Writes `native/audio-service/build/` (or `build-ninja/`) and copies `mm-audio-service.exe`, `mm-rt-test.exe`, `mm-rec-test.exe`, `mm-dsp-test.exe`, `mm-midi-test.exe`, `mm-synth-test.exe` to `build/Release/`. Exits non-zero on failure. | No audio hardware. Needs CMake and Visual Studio C++ tools. No FFmpeg. No network. Never point at the main checkout. |
| `dist.mjs` | Builds and packages the Windows app. `dev` (default) produces "Montage Maker Dev" in `dist-dev/`; `stable` produces `dist/`. Runs `build-native.mjs`, `electron-vite build`, the token check, and `electron-builder`. | npm script `dist` (dev). `dist:stable` is the stable release build: **never run it in this worktree.** | Writes `dist/` or `dist-dev/` (installer, `latest.yml` or `preview.yml`, `app-update.yml`, `win-unpacked/`). Optional flags: `--upload` (needs `GH_TOKEN`, publishes to GitHub), `--sign` (needs `CSC_LINK`, `CSC_KEY_PASSWORD`, `MM_PUBLISHER_NAME`). Without `--upload` nothing is uploaded. | Needs a C++ toolchain (via `build-native.mjs`); a missing native build only warns. Electron and electron-builder use the network when their tooling is not cached. Never pass `--upload` or `--sign` outside the release script. Stable packaging and publication belong to `release-auto.ps1` only. |
| `check-no-tokens.mjs` | Fails the build if a GitHub token (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`) or a `token:` line in an update config is found. Reports the token type, never the token. | npm script `check:tokens` (scans `out` and `package.json`). Also called by `dist.mjs`. Direct: `node scripts/check-no-tokens.mjs <folder-or-file> ...` (defaults: `out`, `dist/win-unpacked`, `dist-dev/win-unpacked`). | Read-only scan. Exit 0 = clean, 1 = token found, 2 = nothing to scan. Exports `findTokens` and `scanPaths`. | No hardware, FFmpeg or network. Never pass the stable install folder. |
| `check-boundaries.mjs` | Module-direction diagnostics (lint:boundaries): platform/UI imports in core, service-to-UI imports, UI-to-service imports, product code depending on tests/tools, and import cycles. Output is WARN; the script exits 0 for findings and throws only on parse or filesystem errors. | npm script `lint:boundaries`. Options: `--root <dir>` (default: current directory), `--json`. | Read-only. Reads source under the areas in `module-areas.mjs`. Prints violations and cycles. | No hardware, FFmpeg or network. Uses `@babel/parser`. |
| `docs-map.mjs` | Generates `docs/MAP.md`: the area table, the file inventory and an inventory SHA-256. | npm scripts `docs:map` (write) and `docs:map:check` (`--check`: fails if `docs/MAP.md` is stale). Option: `--root <dir>`. | Writes `docs/MAP.md` in write mode only. Check mode is read-only. Regenerate after source or contract changes and commit the result. | No hardware, FFmpeg or network. |
| `module-areas.mjs` | Shared library, not a command. Defines the areas (`core`, `services`, `bridge`, `ui`, `audio`, `tools`, `tests`), `inventory()`, `areaOf()`, `slash()` and `digest()`. Used by `docs-map.mjs`, `check-boundaries.mjs` and `health/metrics.mjs`. | Import only; do not run it directly. | Read-only file listing. Skips `node_modules`, build outputs, `out`, `dist`, `.git` and `third_party`. | None. |
| `verify-dev-env.mjs` | Read-only toolchain report: Node, npm, CMake, the Electron, TypeScript, `ffmpeg-static` and `ffprobe-static` packages, the Electron runtime, the FFmpeg binary, the vendored JUCE version, the Visual Studio C++ toolchain, and cached CMake compiler evidence. It installs nothing and prints no environment secrets. | npm script `verify:dev`. Option: `--json`. | Read-only. Prints `OK`/`MISSING` lines and a count. Evidence only: a native build and the runtime tests are still required. | Probes FFmpeg and the Electron runtime, which need `npm ci` first. No network. |
| `benchmark-fixtures.mjs` | Writes the deterministic synthetic benchmark fixtures: a 4 s stereo 48 kHz WAV, a 256x144 PPM image and a 100-scene Markdown script. All content is original and generated here. | No npm script. Run `node scripts/benchmark-fixtures.mjs` to print the manifest only. Add `--output <dir>` to write files. Use an empty folder under `%TEMP%`. | Default: prints the manifest JSON (name, byte length, SHA-256). `--output` writes the three files plus `manifest.json`. It refuses to overwrite a different file and never overwrites existing identical files. Manifest also in `docs/benchmarks/fixtures-manifest.json`. Covered by `test/benchmarkFixtures.test.ts`. | No hardware, FFmpeg or network. Never write fixtures into a user media folder. |
| `health/check.mjs` | Code-health ratchet (`health:check`). Fails only on NEW dependency cycles, new boundary violations, new functions at complexity 40 or above, or parse errors, compared with `docs/benchmarks/health-baseline.json`. | npm script `health:check`. `--update` rewrites the baseline: only after reviewing the diff and recording the review. | Reads the tree and the baseline. Writes the baseline only with `--update`. Run from the worktree root. | No hardware, FFmpeg or network. |
| `health/metrics.mjs` | Code-health metrics: per-module size, cyclomatic complexity, duplication estimates, cycles and boundary violations. | npm script `health:metrics`. Options: `--root <dir>`, `--out <file>`, `--coverage` (also runs the JS test suite under Node coverage; slow). | Prints JSON to stdout, or writes it to `--out`. With `--coverage` it runs the test suite, and fails if the suite fails. | Coverage runs the test suite (no hardware or network needed). |
| `health/coverage.mjs` | Library used by `metrics.mjs`: turns coverage output into a summary and keeps the suite's exit status. | Import only. | None. | None. |
| `health/coverage.test.mjs`, `health/ratchet.test.mjs` | Regression tests for the coverage summary and the ratchet. | `node --test scripts/health/*.test.mjs` (see `health/README.md`). | Read-only except temporary fixture folders under the OS temp directory. | No hardware, FFmpeg or network. |

Not determined from the scripts: none of these scripts run an FFmpeg encode, so FFmpeg is needed only by `verify-dev-env.mjs`'s probe and by the app itself. The native test executables (`mm-*-test.exe`) need the output of `build-native.mjs`; their own hardware requirements were not checked for this file and are not stated here.
