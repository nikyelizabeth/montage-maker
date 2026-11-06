# DAW feature matrix (living)

Source of requirements: `docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt` sections 2 (A-H), 3 and 7. Engine decision: `docs/spec/2026-11-04-daw-engine-adr.md`.

Rules: Status is one of `planned` / `partial` / `implemented` / `tested`. Nothing is marked implemented without a passing test or in-app evidence. Each task updates only its own rows. Platforms: Windows tested only where evidence says so; macOS/Linux are **planned, untested** until a runner or hardware exists. `Release` and `Task` columns show the intended owner; "later" means no task id assigned yet. The `musicStudio` flag is off until task 3295.

| Area | Requirement | Status | Release | Task | Evidence | Platforms (tested / unverified) |
|---|---|---|---|---|---|---|
| Foundation | UI primitives for music (SH3: `src/shared/musicUi.ts`, `components/music/`) | implemented (internal only, not user-visible) | 1.6.x | SH3 | existing code and tests | Windows / macOS, Linux unverified |
| Engine | Engine ADR, licences, boundary | implemented (document only) | 1.6.5 | DAW-B0 | `docs/spec/2026-11-04-daw-engine-adr.md` | n/a |
| Engine | Native audio service + IPC + restart | implemented (Windows only; WASAPI shared, null device) | 1.6.5 | DAW-B1, B7, B8, B10c | `test/native/*`, `test/musicDrills.test.ts` | tested on Windows only; macOS and Linux planned, untested |
| Engine | Real-time command queue and graph | implemented (built-in signal sources only; audio files arrive with DAW-B7); lock-free SPSC queue, parameter slots (coalesce), atomic graph swap with 128-sample crossfade, sample-accurate play/stop/locate/loop, xrun/CPU/late counters, restart rebuild | 1.6.5 | DAW-B3 | `native/audio-service/test/rt_test.cpp` (via `test/rtEngine.test.ts`), `test/native/audioEngineNative.test.ts`, `test/audioGraph.test.ts`, `test/native/rtSoak.test.ts` | Windows (real WASAPI device 5 s, headless 4 x 60 s) / macOS, Linux planned, untested |
| Engine | Timebases, tempo map, sample/frame conversion (section 3) | partial: TypeScript model + shared fixtures done (`src/shared/music/timebase.ts`, `test/fixtures/timebase/`, `test/timebase.test.ts`); native C++ port pending toolchain | 1.6.5 | DAW-B4 | `test/timebase.test.ts` | TS fixtures pass; native unverified |
| A | Music-only / video-only / combined entry points as equal | music-only entry implemented behind the dev flag (DAW-B6: Home tile, File > New, starter section, device status line, startup preference); combined entry planned | 1.6.5 (music-only partial) | DAW-B5, B6, B9, B10 | `test/musicStarter.test.ts` | B6 in-app checks pass (dev override); journey 1 not yet complete |
| A | Create, open, save, duplicate, version, archive, back up, restore, relink music projects | partial: typed, versioned, validated music section in the one project container (`src/shared/music/model.ts`): unknown data kept, newer/corrupt/opaque sections kept read-only, caps, migration skeleton with backup-before-migrate, media-id inventory; save/autosave/recovery/encryption via the existing paths; create-new-music-project is DAW-B6 | 1.6.5 (open/save); create DAW-B6; rest later | DAW-B5, B6; later | `test/musicModel.test.ts`, `test/workspaceMode.test.ts`, in-app `planning/app/checks/daw-b5-run.mjs` | model + real save/reload pass; no UI yet |
| A | Music edits in the single project history (scope `music`, "Undo (Music)") | implemented as ops/undo layer (`store/musicEdits.ts`, `undoScope` in `store/project.ts`); no UI wired yet | 1.6.5 | DAW-B5 | `test/musicModel.test.ts` | store-level only |
| A | Multi-track arrangement (audio, MIDI/instrument, drum, folder, group, aux/return, master, reference, video tracks) | planned | later | later | none | none / all unverified |
| A | Musical and absolute rulers, grid, snapping, selection, regions, markers, loops, punch ranges, sections, templates, color labels | planned | later | later | none | none / all unverified |
| A | Tempo changes, time/key signatures, ramps, tap tempo, count-in, click, pre-roll, anchoring modes | partial: tempo map, step/ramp tempo, signature changes, key as metadata, musical/absolute anchoring done in TS; tap tempo, count-in, click, pre-roll planned (1.6.6) | 1.6.5 (tempo map only) | DAW-B4; later | `test/timebase.test.ts` | TS only |
| A | Clip edits: drag, trim, split, slip, stretch, fades, duplicate, consolidate, bounce, reverse, gain, pitch, grouping, ripple, undo/redo | planned | later | later | none | none / all unverified |
| A | Clip launcher / session view, scenes, loops, deterministic arrangement recording | planned | later | later | none | none / all unverified |
| B | Multichannel interfaces, input assignment, arm, monitoring, metering, latency indicators | planned | 1.6.6 | later | none | none / all unverified |
| B | Multitrack, overdub, punch, loop recording, takes, comping, crash recovery of recordings | planned | 1.6.6 | later | none | none / all unverified |
| B | Record mics, vocals, guitars, keyboards, external instruments | planned | 1.6.6 | later | none | none / all unverified |
| B | Device setup, sample rate, buffer size, disconnect recovery, diagnostics | tested (Windows, WASAPI): enumerate, open 44.1/48 kHz, test tone with level meter, reported latency, xrun counter, simulated unplug/replug (the real unplug of hardware was not tried), per-profile saved choice with fallback notice, copyable redacted diagnostics. Dialog is reachable only through the test host (`MM_TEST_GALLERY=audio`); no Music Studio entry yet | 1.6.5 | DAW-B2 | `test/audioDevices.test.ts`, `test/native/audioServiceNative.test.ts`, `planning/app/shots/165-b2-*.png` | Windows (one output device tested) / macOS, Linux unverified |
| B | Latency calibration, round-trip monitoring/compensation, channel mapping, clock-source awareness | planned (the dialog says "not measured" / "planned") | 1.6.6 | later | none | none / all unverified |
| B | Backends: ASIO and WASAPI (Windows), CoreAudio, ALSA/JACK/PipeWire | partial: WASAPI shared tested; WASAPI exclusive built, untested; ASIO listed as "not available in this build" (Steinberg agreement not signed); CoreAudio, ALSA, JACK, PipeWire listed as planned, untested | 1.6.5 | DAW-B2 | `test/native/audioServiceNative.test.ts`, platform table in the dialog | WASAPI shared on Windows / the rest unverified |
| B | Recording survives a busy renderer, docked windows moving, imports, video preview | planned | 1.6.6 | later | none | none / all unverified |
| C | MIDI device in/out, recording, piano roll, step editor, drum grid, event list, CC lanes, SysEx | partial: DAW-D0 versioned note/controller clip model and pure undo commands only; device/playback/UI remain unavailable | 1.6.7 | DAW-D0..D5 | `test/midiData.test.ts`: schema limits, unknown/newer preservation, scoped undo, encrypted container, ARCH-2 projection and tempo fixtures | model tested on Windows; devices/UI/platforms unverified |
| C | Scale/chord tools, arpeggiators, quantize, humanize, swing, MIDI effects, drum maps, pattern clips | planned | later | later | none | none / all unverified |
| C | Controller mapping, control surfaces, MIDI Clock/MTC | planned | later | later | none | none / all unverified |
| C | MPE, per-note expression, MIDI 2.0 / UMP | planned | later | later | none | none / all unverified |
| C | Standard MIDI file import/export with tempo maps | planned | later | later | none | none / all unverified |
| D | Built-in synth, sampler, drum machine, drum rack, preset browser | planned | later | later | none | none / all unverified |
| D | Sample library browser, slicing, loop detection, key/BPM analysis, tags, packs | planned | later | later | none | none / all unverified |
| D | Multisample mapping, velocity layers, round-robin, sampler patch import/export | planned | later | later | none | none / all unverified |
| D | Beat creation, step sequencing, pattern/MIDI/region conversion | planned | later | later | none | none / all unverified |
| D | Presets, templates, freeze / commit / bounce-in-place | planned | later | later | none | none / all unverified |
| E | Mixer: strips, fader, pan, groups, folders, polarity, sends, returns, subgroups, sidechain, routing matrix, VCA, macros, master | planned | 1.6.5 (audio tracks gain/pan only, if B7 delivers) | DAW-B7; later | none | none / all unverified |
| E | Inserts, bypass, dry/wet, reorder, chain copy, presets, undoable parameters, automation modes, breakpoint editing | planned | later | later | none | none / all unverified |
| E | Built-in effects (EQ, dynamics, reverb, delay, modulation, saturation, imaging, noise reduction, pitch/time, metering) | planned | later | later | none | none / all unverified |
| E | Bus/sidechain compression, parallel processing, racks, plugin automation, freeze, bounce, render-in-place, hardware inserts | planned | later | later | none | none / all unverified |
| E | Plugin delay compensation, CPU/buffer metrics, channel formats, clipping indication | planned | later (1.6.8+) | later | none | none / all unverified |
| E | Visual tools: EQ spectrum, FFT/spectrogram, phase/correlation, peak/RMS/LUFS, waveforms | planned | later | later | none | none / all unverified |
| F | VST3 instrument/effect hosting; AU, CLAP, LV2 evaluated and staged | planned | 1.6.8 | later | none | none / all unverified |
| F | Background plugin scan, cache, quarantine, management, presets, missing-plugin recovery, editors in detachable windows | planned | 1.6.8 | later | none | none / all unverified |
| F | Crash isolation for plugins, state save/restore, relinking | planned | 1.6.8 | later | none | none / all unverified |
| F | Licensing clarity for bundled effects, instruments, samples, SDKs, encoders (see `docs/THIRD-PARTY-AUDIO.md`) | partial (engine and SDK licences recorded; codecs and bundled content not yet decided) | 1.6.5 | DAW-B0 | `docs/THIRD-PARTY-AUDIO.md` | n/a |
| G | Sample-level waveform editing, spectrogram, fades, clip gain, comping, de-click, noise reduction, transients, warping, slicing, stretch/pitch | planned | later | later | none | none / all unverified |
| G | Vocal comping, pitch correction, formant, harmonies, de-essing, dialogue cleanup, silence detection, templates | planned | later | later | none | none / all unverified |
| G | Destructive operations explicit and backed up; nondestructive default | planned | later | later | none | none / all unverified |
| G | Audio-to-MIDI, transcription, stem/source separation, alignment (AI stages) | planned | 1.6.20 | later | none | none / all unverified |
| H | Loudness metering, true-peak, LUFS targets, limiting, dither, SRC, bit depth, stereo/mono, stems, track exports, MIDI export, batch | planned | later | later | none | none / all unverified |
| H | Reference-track A/B, gain staging, mastering chain, monitoring levels, high-quality offline render | offline render: WAV implemented (DAW-B8, row below); the rest planned | later | later | none | none / all unverified |
| H | Export WAV, FLAC, AIFF, MP3 and other licensed formats with metadata | WAV 16/24-bit and 32-bit float: implemented behind `musicStudio` (DAW-B8: File > Export > Mix as WAV…, job, deterministic, real-time = offline at 0 LSB); FLAC, AIFF, MP3, stems, metadata, sample-rate conversion: planned | 1.6.5 (WAV) | DAW-B8; later | `test/native/audioRenderNative.test.ts`, `test/audioRender.test.ts`, `planning/app/checks/b8-run.mjs` | WAV verified in the dev build; the rest unverified |
| H | Multi-format song and video export with deterministic render parity | planned | later | later | none | none / all unverified |
| Section 3 | Music + video as one production: common transport/timebase, sample-accurate scheduling, frames/timecode, drift correction | planned | 1.6.5 (timebase contract), later | DAW-B4; later | none | none / all unverified |
| Section 3 | Play music and video in sync, scrub, monitor video while recording/mixing, switch Montage / Music Studio / detached Player | planned | later | later | none | none / all unverified |
| Section 3 | Live MIDI/instrument/vocal/stem/bus feed into the video session; cached proxy renders with invalidation | planned | later | later | none | none / all unverified |
| Section 3 | Beat markers, onset/downbeat detection, snapping, cuts-to-beat, waveform overlays | planned | later | later | none | none / all unverified |
| Section 3 | Visualizers, lyric-video timing, music-driven animation, panels synced to parts | planned | later | later | none | none / all unverified |
| Section 3 | Tempo/arrangement change: anchoring and retiming rules, no silent drift, preview/export parity | planned | later | later | none | none / all unverified |
| Section 3 | Unified asset inventory, versioning, relink, frozen stems, undo boundaries across workspaces, portability | planned | later | later | none | none / all unverified |
| Section 3 | AI-assisted approved edits across music/video with validation, logs, undo | planned | 1.6.20 | later | none | none / all unverified |
| Section 3 | Protected source material, encryption, profile boundaries across music UI, windows, render, plugins | planned | 1.6.5 (service boundary), later | DAW-B1, B7; later | none | none / all unverified |
| Section 7 | Startup modes and end-to-end journeys (music-only without montage, video-only unchanged, combined promotion) | planned | 1.6.5 (journey 1 partial) | DAW-B10 | none | none / all unverified |
| Section 7 | Usability at common window sizes, multi-monitor, keyboard focus, overflow navigation | planned | later | later | none | none / all unverified |
| Section 7 | Multi-input recording while the UI is busy; no dropouts or data loss | planned | 1.6.6 | later | none | none / all unverified |
| Section 7 | MIDI keyboard performance to instrument tracks, piano roll edits, automation, save/reopen, render | planned | later | later | none | none / all unverified |
| Section 7 | Host VST3 instruments and effects, restore state, survive scan failure, missing plugins | planned | 1.6.8 | later | none | none / all unverified |
| Section 7 | Multitrack song with sends, sidechain, EQ/compression, automation, tempo changes; offline export timing matches | planned | later | later | none | none / all unverified |
| Section 7 | Synchronized music video from one session: variable tempo, seeking, punch with video, beat cuts, export A/V sync | planned | later | later | none | none / all unverified |
| Section 7 | Recover interrupted recordings and autosaved sessions without losing source or protected data | planned | 1.6.6 | later | none | none / all unverified |
| Section 7 | Long sessions, many tracks/notes, large libraries, simultaneous video previews: profiling and benchmarks | planned | later | later | none | none / all unverified |
| Section 7 | Detached windows across monitors, accessibility, hidden/private, decoy/locked states, layouts, portability | planned | later | later | none | none / all unverified |
| Section 7 | Platform-specific devices/backends and packaging on Windows, macOS, Linux | partial: Windows WASAPI device setup done (DAW-B2); packaging, macOS, Linux planned | 1.6.5 (Windows), later | DAW-B2 | `test/native/audioServiceNative.test.ts` | Windows WASAPI shared / macOS, Linux planned, untested |
| Section 7 | Feature matrix kept honest (this file) | partial | 1.6.5 | DAW-B0 | this file | n/a |
