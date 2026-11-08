# Montage Maker 1.6.8

## What's new to try

- **Play a sampler.** Add audio files as zones, set key ranges, root notes and voices, undo and redo edits, save and reopen. Mix as WAV uses the same zones. Import an SFZ file (with a report of unsupported opcodes) or export and import the patch as JSON. Missing samples can be relinked. Sample files stay where they are; a patch stores names, not audio.
- **Browse and audition samples.** The shared sample browser has tags, favourites, drag-in, a pack index (reads `pack.json` only), audition with Play/Stop, and slicing with a per-slice audition button. Protected samples audition from the encrypted file and never leave plaintext on disk.
- **Edit a drum pattern.** A step grid per row with on, velocity, probability and ratchet, and conversion of a drum pattern to MIDI clips.
- **Transform notes in the piano roll.** Quantize, humanize (seeded), swing and groove on the selected notes; Apply is one undo step.
- **Fold recorded takes to a scale** (optional, off by default). Folding is applied after capture; unfolding rebuilds from the untouched take.
- **Keys, pads and chords** in the keyboard panel: a 4 x 3 pad grid and diatonic chord buttons (triad, 7th, 9th, strum). The pads and chord buttons are shown, but their sound is not wired yet.
- **A mixer strip.** Strip name, colour and icon, record arm, typed exact values, meters, hide/show, and a pan-law choice on the master strip (0, -3, -4.5, -6 dB). Pan law applies to instrument and MIDI sources only; audio-file clips are not changed by it.
- **Clip gain envelope.** Alt+click draws a gain envelope on an audio clip. Protected projects keep it encrypted.
- **Metronome and tuner.** A tempo-following click with accent, clicks per beat and a count-in of 0, 1, 2, 4 or 8 beats, and a tuner fed from input 1. Clicks are never included in renders or bounces.
- **Reverse, consolidate and bounce** an audio clip, and clear a comp in the take lanes. Each is one undo step.
- **Login chooser** shows the listed profiles as tiles on the lock screen.
- **Studio look.** Video, Music, Combined, Player, Browser, Home, Onboarding and the Profile and Settings dialogs were restyled toward the design boards. Matching is checked by screenshot comparison, not by eye; see the fidelity sign-off in planning/reports/fidelity/SIGNOFF.md.

Music Studio stays behind its `musicStudio` preview flag. Protected data stays encrypted: sampler and drum data, derived audio and envelopes never reach disk unencrypted nor the shared cache.

## Changes

- Sampler: zone model and editor, JSON patch export/import, SFZ import, relink of missing samples (DAW-D10, D11).
- Drum pattern storage, step editor and MIDI conversion (DAW-D12b).
- Sample browser: tags, favourites, drag, pack index, loop find/apply, audition; slice editor with audition (DAW-D13b, D13c).
- Note transform panel (DAW-D6b) and post-capture scale fold for recorded takes (DAW-D7c).
- Mixer strip basics, meters and view state (MX-1c); clip gain envelope (MX-3b, MX-3c); pan law UI (MX-4b).
- Metronome, count-in and tuner (MU-7b).
- Clip reverse, consolidate, bounce and comp clear (DAW-CARRY-4b).
- Lock-screen profile chooser and shared studio shell work (UX tasks).

## Limits

- Not in 1.6.8: time stretch (change of tempo without pitch change); key analysis of samples; native loop playback (loop points are saved, not played); one-shot conversion of a slice; EXS and NKI import; live-input scale lock (a fold applies to recorded takes only); audition of chord pads and arpeggios; drum maps, MIDI effects and pattern clips.
- CARRY-3 (audio clip edit controls and take lanes) is partial: see [DAW-CARRY-3 report](../planning/reports/DAW-CARRY-3.md). Sample-level editing (waveform editing, spectrogram, de-click, noise reduction, transients, warping, slicing into clips, time stretch, pitch shift) is not in this release.
- Mix export is WAV only. FLAC, MP3 and stems are not in this release.
- No VST or other plugin hosting.
- Hardware-only checks are not claimed: audible output of the sampler, drum machine, metronome and tuner was not heard on a real audio device (the harness has no audio device); physical MIDI keyboards; a 4K display at 150 %; real multichannel input. macOS and Linux are untested.
- Not simulated: a real Windows sign-out while a MIDI take is recording.
- Saved project fields and unknown future values are preserved.

## Verification

Gate: [QA-1.6.8f](../planning/reports/QA-1.6.8f.md) (`Result: done`, no critical or high findings open). Windows 11 only.

- `npm run typecheck`: clean.
- `npm test` (this prep commit): tests 2912, pass 2911, fail 0, skipped 1.
- `npm run build`: ok.
- `npm run qa:ui` pr matrix (QA-1.6.8f): 730 checks, 725 pass, 0 fail, 5 untested, 0 blocking.
- Sampler, relink and protected reopen in-app checks: `claude-sampler-editor` 17/17, `claude-sampler-relink` 12/12, `claude-sampler-protected-reopen` 9/9.
- Clip derive, comp and protected envelope: `daw-carry-4b-derive` (Reverse, Consolidate, Bounce, Undo) and `mx3c-protected-envelope` (protected reopen, no plaintext WAV).
- Pan law: `mx4b-pan-law-ui` 5/5, `mx4b-pan-law-journey` 9/9.
- Metronome and tuner: `mu7b-metronome` pass (panel on/off, no sync error).
- Note transform: `claude-note-transform` 6/6.

Existing unsigned-build and licensing constraints from earlier releases continue: builds are unsigned (SmartScreen can warn), and no ASIO shipping without its agreement.

Existing app identity and user data are preserved.
