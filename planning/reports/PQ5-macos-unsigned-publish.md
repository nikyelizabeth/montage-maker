# PQ5-macos-unsigned-publish

Agent: Claude
Result: partial

## What / why
- `package.json` build.mac: dmg + zip for arm64 and x64, hardened runtime, entitlements (`build/mac/entitlements.mac.plist`: JIT, audio-input, camera), `NSMicrophoneUsageDescription`/`NSCameraUsageDescription`, audio service + FFmpeg extraResources. No identity/notarize keys: signing is driven by secrets only.
- `native/audio-service/CMakeLists.txt`: `if(APPLE)` block (CoreAudio/CoreMIDI). UNVERIFIED, no Mac available.
- Updates: `installKind('darwin', ...)` returns `mac-unsigned` (notice + download link only) unless `out/mac-signed` is packed (CI writes it only when signing secrets exist), then the normal auto-update path. Files: `src/shared/updates.ts`, `src/main/updates.ts`.
- `.github/workflows/release-platforms.yml`: `macos` job, disabled unless repository variable `MAC_CI_ENABLED == 'true'`; unsigned (`CSC_IDENTITY_AUTO_DISCOVERY=false`) unless secrets exist; dry run by default; never publishes a draft.
- `scripts/ci/check-packaged-service.mjs`: `darwin` supported.
- `docs/MACOS-BETA.md`: download text "macOS (unsigned beta)" with the Open Anyway steps.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/linuxPackaging.test.ts`: tests 11, pass 11, fail 0. `npm run typecheck`: clean. Full npm test/build not run (not the last commit of a stage; no CSS).

## Not done (queued as 3592b-PQ5-macos-ffmpeg-and-first-ci-run)
- Self-built macOS FFmpeg (no build script; macos job fails loudly until `vendor/ffmpeg-mac` exists).
- First real run of the macos job and CoreAudio compile; Keychain safeStorage check (item 6): cannot run on Windows.

## Needs owner
- macOS CI minutes: set repository variable MAC_CI_ENABLED=true when acceptable.
- Purchase (never bought by an agent): Apple Developer Program for signing + notarization; then add secrets CSC_LINK, CSC_KEY_PASSWORD, APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID.

## Deviations
docs/MAP.md not regenerated (no module boundary changes). In-app/UI checks: none (no UI change).
