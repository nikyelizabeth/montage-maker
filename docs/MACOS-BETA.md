# Montage Mirage for macOS (unsigned beta)

macOS builds ship from 1.6.10 as **macOS (unsigned beta)**. Use this text on the release notes and download page.

## Downloads
- `Montage-Maker-<version>-mac-arm64.dmg` (Apple silicon) and `Montage-Maker-<version>-mac-x64.dmg` (Intel). The `.zip` files are the same app for manual installs.

## Opening an unsigned app
The app is not signed or notarized, so macOS blocks the first launch:
1. Open the `.dmg` and drag Montage Maker to Applications, then try to open it once (it will be refused).
2. Open **System Settings > Privacy & Security**, scroll to the message about "Montage Maker", and click **Open Anyway**.
3. Confirm with your password. Later launches work normally.

## Updates
Unsigned apps cannot update themselves. The app checks the release feed and shows "new version available" with an **Open Download Page** button; download and replace the app. A signed build updates automatically.

## Audio, microphone
The audio service uses CoreAudio. The first recording asks for microphone access (System Settings > Privacy & Security > Microphone). ASIO, WASAPI and VST3 plugin hosting are not available on macOS yet.

## Secrets
Protected profiles, saved passwords and AI keys use the macOS Keychain through Electron `safeStorage`.

## Known limitations (honest list)
- Beta: no Mac has built or run this yet; the first run is the CI job `macos` in `.github/workflows/release-platforms.yml` (disabled until the repository variable `MAC_CI_ENABLED` is `true`).
- The self-built macOS FFmpeg (`scripts/ffmpeg/mac-build.sh` -> `vendor/ffmpeg-mac`, native per arch, same pinned sources as Windows/Linux, `montage-mirage` version string, VideoToolbox/AudioToolbox on, NVIDIA/Windows hooks off) exists but has never been run on a Mac. Only the configure flags are unit-tested.
- Corresponding source: the mac build uses the same pinned archives in `artifacts/ffmpeg/src` as the Windows and Linux builds, so the existing release corresponding-source archive (`npm run` source-archive step, attached to every release) covers it; `mac-build.sh` adds no sources of its own.
- Keychain `safeStorage` check (3552) not yet run on macOS.
- Unsigned, not notarized.

## Owner purchase (never bought by agents)
Apple Developer Program (signing + notarization). Then add secrets `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`; no code change is needed.
