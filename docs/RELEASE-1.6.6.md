# Montage Maker 1.6.6

Music Studio preview: recording, recovery and audio protection improvements. Windows release artifacts are built and published only by `planning/release-auto.ps1`: installer, blockmap, update metadata and portable ZIP. Builds remain unsigned; Windows SmartScreen can warn. Existing app identity and user data are preserved.

## Changes

- Arm available inputs, monitor levels and record audio. Ordinary finished takes become clips with one-step undo. Loop/punch recording uses existing project ranges.
- Interrupted recordings remain recoverable. Quit, sign-out, lock and capture failures stop safely and keep captured audio; dropped frames are surfaced as errors.
- Protected captures, recovered takes and mixes stay encrypted. Enabling protection copies and switches audio references without deleting originals automatically. The notice offers Show files and Keep originals; removal requires explicit confirmation and reference safety checks. Locked projects remain pending until unlocked.
- Direct audio track gain, pan, mute/solo and master controls remain available. Transport can detach and dock. Unavailable controls are hidden; saved unsupported settings are retained, explained, and prevent a mix export from silently omitting them.

## Limits

Music Studio is still a preview behind `musicStudio`. Protected takes are saved encrypted but cannot yet be placed in the arrangement. Input latency compensation, count-in/pre-roll, comp/take-selection editing, additional clip editing, GUI inserts, group/send/output routing, reverse/consolidate/bounce, MIDI/instruments, plugins and Combined export remain unavailable. Only WAV mix export is available. See [availability](1.6.6-availability.md) and the [feature matrix](DAW-FEATURE-MATRIX.md). Saved project fields are preserved.

Windows checks cover production builds, 2174 passing JavaScript tests (one skipped), 39 native tests plus 14 capture integration tests, real-device output, isolated capture/recovery, protection and Private/decoy boundaries. Two 610-second [CPU/memory measurements](benchmarks/daw-1.6.6-soak.md) report zero capture loss/xruns/overruns for their stated workloads. Physical four-input recording, two-monitor/mixed-DPI layouts, macOS/Linux and long-duration hardware sessions remain untested. Release automation must still verify packaged binaries and smoke-start the package before publication.

Existing unsigned-build and licensing constraints from 1.6.5 continue: JUCE Starter development/revenue limits, no ASIO shipping without its agreement, and signing prerequisites before commercial release.
