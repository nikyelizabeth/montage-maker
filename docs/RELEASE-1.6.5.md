# Montage Maker 1.6.5

Release tag `v1.6.5`. The first DAW release: the audio engine foundation for Music Studio, plus a JUCE licence notice, built from `master` with `npm run dist:stable` (stable channel). It produces the installer `Montage-Maker-Setup-1.6.5.exe` (+ `.blockmap`), `latest.yml` (the update metadata the app's updater reads) and a `Montage Maker 1.6.5 win-x64.zip` (the same app unpacked, not part of updates).

Both are **unsigned**, so Windows SmartScreen warns on first launch ("More info" -> "Run anyway"). The download is protected by its SHA-256/SHA-512 checksum and the HTTPS release source until signing exists. The checksum shows the file was not damaged; it does not show who published it.

## Upgrading
- In the app: **About and updates -> Check for updates -> Download -> Restart & Install Now**. 1.6.4 offers 1.6.5 this way.
- Same app id and folders as 1.6.4. Your projects, autosaves, Libraries, profiles, credentials, settings, browser data and layouts are kept.

## What's new

### Music Studio (preview)
- A **Music Studio** workspace is now switched on in this build. It is a first version: create a music project (with a starter arrangement), add audio clips, arrange them on bars, beats and seconds with snapping, set track faders, pan, mute and solo, use a master strip with a peak meter, and play or loop from a transport bar.
- **Mix as WAV** (File > Export) renders the arrangement offline; the same project rendered twice gives identical files.
- Playback and rendering run in a separate native audio service, not in the editor window. If the service stops during playback it is restarted, and a missing device falls back to a null output.
- Protected (encrypted) audio plays without writing plaintext to disk.
- Video projects are unchanged by Music Studio; the video editor works as before.

### Audio engine groundwork (no visible change)
- Engine decision recorded in `docs/spec/2026-11-04-daw-engine-adr.md`: JUCE 9 (Starter licence, used for development), a native out-of-process audio service over a named pipe, and the paid-licence prerequisites for a commercial release.
- Third-party notices: the About screen's licence list names JUCE 9.0.5 and its EULA.
- Render plan, colour and alpha policy, and resource tier types for the future export engine were added as specifications and types only; export output is unchanged.

## Known limitations
- Everything listed for 1.6.4 and earlier still applies (unsigned builds, AMD and Intel encoders not hardware-tested, local AI limits, multi-monitor behaviour untested, Windows only, protection limits in `docs/SECURITY.md`), except the items this release addresses.
- **Music Studio is a preview.** It has no MIDI, no recording, no plugins (VST3 is planned for a later release), and no FLAC or MP3 export. Combined music + video export is not yet available.
- Live playback can give a different mix on the first and second pass; this is an open item under review.- Music Studio was checked with automated tests and in-app journeys on one Windows machine. macOS and Linux are untested.
- Full list: "Unresolved issues" in `docs/HANDOFF.md`.

## Before commercial release
- JUCE: the Starter licence covers development and use while revenue over the previous 12 months is under $20,000. Above that, a paid JUCE licence is needed before sale (see section 9 of the engine ADR).
- Steinberg ASIO: a licence agreement is required before ASIO support is shipped. Not in this release.
- Code signing: still required before commercial release (see `docs/RELEASING.md`).
