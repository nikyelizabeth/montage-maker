# Montage Maker 1.6.9

## What's new to try

- **Build a song in Music Studio.** Create a music project, record or add audio and MIDI, play instruments, mix, export and reopen. The song journey is checked end to end in the real app, with and without protection.
- **Mix an instrument track like a track.** MIDI and instrument tracks now have a mixer strip with a fader, dB and pan entry, mute, solo and lock. Changes survive save and relaunch, and a fader or pan change while instruments play takes effect without restarting them.
- **Browser menus work.** The Browser menus are now real menus: items respond, toggling a menu closes it, and the account menu no longer dismisses itself.
- **All bookmarks opens**, with a Private window item and matching bookmark menus.
- **Preferences** shows Profile and Security inline.
- **Login.** The PIN pad is shuffled on each unlock, and a failed unlock shows an alert.
- **The New Music Project dialog is translatable.** Its text now comes from the translation layer (first step of the i18n foundation). English only; no other languages are shipped.

Music Studio stays behind its `musicStudio` preview flag. Protected data stays encrypted: recorded audio, stems, mixes and derived files never reach disk unencrypted nor the shared cache.

## Changes

- Music song journey (DAW-D18): audio and instrument tracks, save and two relaunches into Music Studio with the same music hash, and protected outputs only as `.mmenc`.
- Instrument strip gain and pan (DAW-D18b): applied in the engine at the instrument's track gain and pan law; live fader-only changes are sent without retiring the instrument host.
- Stems of audio tracks render with every instrument silenced (fixed: they failed "invalid instruments").
- Busy-UI recording: a 30 s two-input take with page switches and blocked main-thread periods, 0 lost, 0 dropped, 0 xruns.
- Freeze and bounce of instrument tracks, with real-time bounce matching offline render byte for byte (native tests).
- i18n foundation (PQ-3, partial): shared `t()` layer, pseudo-locale for isolated runs, lint for hard-coded text and physical CSS properties.

## Limits

- Hardware checks were run on one Windows 11 PC with a null test clock and the on-screen MIDI keyboard. Physical audio interfaces, physical MIDI controllers, a 4K display at 150 %, and real multichannel input are untested.
- Audible output of instruments and samples was not heard on a real device in this release's checks.
- macOS and Linux are untested.
- PQ-3 is partial: only the New Music Project dialog is extracted. Templates and the rest of the app are still English. No translations exist yet, and RTL is not tested.
- Not in 1.6.9: plugin hosting, time stretch, EXS/NKI import, live-input scale lock, and sample-level editing (see the 1.6.8 limits for the rest).
- Browser menus and bookmarks were verified by the owner by hand on the 1.6.9 development builds, and by the real-click check.
- Saved project fields and unknown future values are preserved.

## Verification

Gate: [QA-1.6.9](../planning/reports/QA-1.6.9.md) (`Result: done` from QA-1.6.9g, qa:ui pr 731 checks, 0 blocking, two known medium 1366x768 music diffs). Windows 11 only.

- `npm run typecheck`: clean.
- `npm test` (this prep commit): tests 3975, pass 3972, fail 0, skipped 3.
- `npm run build`: ok (two INEFFECTIVE_DYNAMIC_IMPORT warnings, not errors).

Existing unsigned-build and licensing constraints from earlier releases continue: builds are unsigned (SmartScreen can warn), and no ASIO shipping without its agreement.

Existing app identity and user data are preserved.
