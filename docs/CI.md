# Continuous integration (PQ-5)

Workflows live in `.github/workflows/`:

- `ci.yml` — build and test on Windows, Linux and (gated) macOS. Free runner minutes only.
- `architecture-contracts.yml` — boundary lint, MAP check and the architecture scaffolding test on Ubuntu.

## Jobs in `ci.yml`

| Job | Runner | Steps | Status |
|---|---|---|---|
| `windows` | windows-latest | `npm ci`, `typecheck`, `build`, `npm test`, `build:native`, `test:native` | Written; **unverified** until the first GitHub run |
| `linux` | ubuntu-latest | `npm ci`, `typecheck`, `build`, `npm test`, then `xvfb-run node scripts/ci/launch-smoke.mjs` | Written; **unverified** until the first GitHub run |
| `macos` | macos-latest | `npm ci`, `typecheck`, `build`, `npm test` | Off by default (see below) |

`scripts/ci/launch-smoke.mjs` starts the built app (`out/main/index.js`) under Electron with `--no-sandbox` and a throwaway `MONTAGE_USER_DATA` folder. It passes if the app is still alive after 20 seconds and fails on an early exit. It never touches real user data.

## macOS is gated (needs owner)

The macOS job runs only when the repository variable `MM_CI_MACOS` is `'true'`. Reason: if the repository is private, macOS runner minutes are billed at a multiple of Linux minutes, and the free allowance cannot be proven. The owner decides whether to enable it (Settings → Secrets and variables → Actions → Variables). Nothing here buys minutes.

## Not in CI yet

- Native build and tests on Linux and macOS: `scripts/build-native.mjs` drives CMake with MSVC on Windows only. Linux (JUCE ALSA/JACK) and macOS native builds need portability work.
- Artifact publication: none. Linux and macOS uploads belong to 1.6.10 and need the Linux insecure-credential refusal (safeStorage `basic_text`) first.
- Signing and notarisation for macOS: needs an Apple Developer Program purchase (owner).

## Testing status

Results are labelled **tested** only after a green run on the platform. Until the first run on GitHub, all three jobs are **unverified**. Any failure found by the first run is a portability fix to be made in a follow-up commit, not a reason to weaken a test.

**Hosted registration (2026-11-10, re-checked):** repository Actions are enabled; local `develop` and `lane-b` already include `.github/workflows/ci.yml`, but that file is still **not** on `origin/develop` (only `architecture-contracts.yml` is registered remotely; local develop ~252 commits ahead of origin). Until `ci.yml` is on the remote default branch, the `CI` workflow cannot be listed or dispatched (`gh workflow run ci.yml` → 404). See `docs/process/CI-SETUP-CHECKLIST.md` status check and `planning/reports/PROC-ci-first-green-runs.md`.
