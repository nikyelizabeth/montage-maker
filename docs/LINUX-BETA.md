# Montage Mirage for Linux (beta)

Linux builds ship from 1.6.10 as **Linux (beta)**. Use this text on the release notes and download page.

## Downloads (x64)
- `Montage-Maker-<version>-linux-x64.AppImage`: run it directly (`chmod +x`). Updates itself through the release feed (`latest-linux.yml`).
- `Montage-Maker-<version>-linux-x64.deb`: installs to `/opt/Montage Maker`. It does not update itself: the app shows an "update available" notice with an **Open Download Page** button, and you install the new `.deb` with your package manager.

## Audio
The audio service uses ALSA and JACK. PipeWire works through its ALSA (`pipewire-alsa`) and JACK (`pipewire-jack`) compatibility layers; there is no native PipeWire back end. ASIO and WASAPI are Windows only.

## Known limitations (honest list)
- Beta: built and smoke-tested on Ubuntu 22.04 CI only; not yet verified on real audio hardware or other distributions.
- No plugin (VST3) scanning or hosting: the plugin scanner and host are Windows-only for now.
- Windows-only features that depend on the Windows sandbox are not available.
- The bundled FFmpeg is the `ffmpeg-static` build, not the self-built Windows FFmpeg; codec availability can differ.
- Project-file MIME type (`*.montage.json`) is registered by the `.deb` only; the AppImage does not register it.
- arm64 is not built (no free runner configured).
- Builds are unsigned.
- Protected profiles, saved passwords and AI keys need a working system keyring (libsecret/kwallet); without one these features are refused (see `PQ5-linux-safestorage-guard`).

## Building
CI: `.github/workflows/release-platforms.yml` (runs when a release is published; manual runs are a dry run unless `upload` is ticked).
Fallback: `scripts/build-linux-wsl.ps1` builds through WSL.
