# Montage Maker 1.6.7

## What's new to try

- **Record MIDI and play it with the built-in synth.** Arm a MIDI input, record a take into an instrument track and get one clip with one undo step. Takes survive a lock, a quit or a crash and are offered again after restart.
- **Edit MIDI in the piano roll.** Create, select, move, resize, delete and change velocity of notes, and edit controller lanes (CC, pitch bend, pressure, program) and SysEx events in the event list. Edits are data-only and save with the project.
- **Pick a built-in instrument preset** from the piano-roll toolbar. Play and WAV mix use the same sound. Bounce to audio and Freeze track are described in the help; they were not separately exercised in QA.
- **Safer projects.** Automatic rolling backups with restore-as-copy, and a read-only mode for projects made by a newer version. Local crash diagnostics are written on this computer only; nothing is uploaded.
- **Mixer routing.** Choose outputs, group and return buses, pre/post sends and polarity in the mixer. Protected takes can be placed in the arrangement and input latency compensation is applied.

Music Studio stays behind its `musicStudio` preview flag. Protected data stays encrypted: MIDI takes, instrument renders and derived audio never reach disk unencrypted.

## Changes

- MIDI: device setup, input and output with explicit setup (never reconnected automatically), tempo-change aware recording and playback, take lock and recovery.
- Piano roll (data editing), controller and SysEx event editing with exact byte preservation of unknown messages.
- Built-in polyphonic synth with presets; instrument playback and WAV render. Instrument tracks refuse inserts, sends, folders and comping in playback and export with a message; the data is kept.
- Carry-overs from 1.6.6: input latency compensation, protected take placement, and mixer routing UI.
- Backups: rolling backups of projects, restore-as-copy, backup policy setting and drill.
- Local crash diagnostics with redaction; no network use.

## Limits

- Mix export is WAV only. FLAC, MP3 and stems are not in this release.
- No instrument patch editor and no plugin hosting (VST, CLAP, AU, LV2 are later releases).
- Detached Music editor windows are not available; the piano roll is docked.
- Hardware-only checks are not claimed: physical MIDI keyboards, a real device unplug (simulated only), a 4K display and real four-input recording. macOS and Linux are untested.
- Not simulated: a real Windows sign-out while a MIDI take is recording. Updater rollback and pinning are not part of this release.
- The older-project check used a file rewritten to the 1.6.6 format; no file written by a released 1.6.6 build was tested.
- Saved project fields and unknown future values are preserved. Projects made by a newer version open read-only.

## Verification

Gate: [QA-1.6.7](../planning/reports/QA-1.6.7.md) (`Result: done`, final status and continuation reports QA-1.6.7b to k). Windows 11 only.

- `npm run typecheck`: clean.
- `npm test` (this prep commit): see [PREP-1.6.7 report](../planning/reports/PREP-1.6.7.md) for the counts.
- `npm run test:native`: 48/48 (QA-1.6.7k).
- In-app (isolated profiles): MIDI record 15/15, recovery 10/10, graceful quit 9/9, piano-roll play and WAV render 11/11, protected reopen 10/10, privacy/decoy 1.6.7g, 1280x800 layout 1.6.7h, older/newer project 6/6.
- Real WASAPI soak of 610 s with 0 xruns and the 1.6.7 real-workload benchmark (QA-1.6.7i, QA-1.6.7k).
- `npm run health:check`: no new regression. `npm run audit:release`: zero production advisories.

Existing unsigned-build and licensing constraints from earlier releases continue: builds are unsigned (SmartScreen can warn), JUCE Starter development and revenue limits apply, and no ASIO shipping without its agreement.

Existing app identity and user data are preserved.
