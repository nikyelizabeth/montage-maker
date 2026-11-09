# DAW feature matrix (living)

## 1.6.8 release availability (2026-11-08, PREP-1.6.8)

Available in 1.6.8 (Windows, behind `musicStudio`, checked in-app or by unit/native tests as listed in [RELEASE-1.6.8.md](RELEASE-1.6.8.md)): sampler zones, patch JSON and SFZ import, relink of missing samples; sample browser tags, favourites, drag, pack index, audition, loop find/apply (points saved, not played); slice editor with audition; drum pattern step editor and MIDI conversion; note transform (quantize, humanize, swing, groove); post-capture scale fold for recorded takes; mixer strip basics, meters and pan law; clip gain envelope (protected reopen proven); metronome, count-in and tuner; reverse, consolidate, bounce and comp clear on audio clips.

Not available in 1.6.8, or partial: live-input scale lock; chord-pad and arpeggio audition; sample key analysis and native loop playback; slice conversion; time stretch; sample-level editing (CARRY-3); EXS/NKI import; drum maps and MIDI effects; FLAC/MP3/stems export; plugin hosting. Audible output of the sampler, drum machine, metronome and tuner was not verified on a real audio device. Details: [RELEASE-1.6.8.md](RELEASE-1.6.8.md).

Older entries below are the development history and keep their original wording.

## 1.6.7 release availability (2026-11-07, PREP-1.6.7)

Available in 1.6.7 (Windows, behind `musicStudio`, verified in-app by QA-1.6.7 / QA-1.6.7k): MIDI take recording with one clip and one undo step, lock/quit/recovery of takes, tempo-change record and play; piano roll note editing and controller/SysEx data lanes (data-only editing); built-in polyphonic synth with preset picker for instrument tracks, played and rendered to WAV mix; protected project reopen of MIDI and instrument data; CARRY-1 input latency compensation and protected take placement; CARRY-2 mixer routing UI; PQ-1 local crash diagnostics (no upload); PQ-2 rolling backups and restore-as-copy. Bounce to audio and Freeze track are in help but were not separately exercised in QA-1.6.7.

Not available in 1.6.7: FLAC, MP3 and stems export (WAV mix only; 1.6.9 adds AIFF/FLAC/MP3 and stems, in-app and native null-test evidence pending, see DAW-D17b); instrument patch editor; VST/plugin hosting; detached Music editor bodies (CARRY-5); MIDI controller/SysEx transmission to hardware beyond the built-in synth. Physical MIDI hardware, 4K display, real multichannel input and macOS/Linux are untested. Details: [RELEASE-1.6.7.md](RELEASE-1.6.7.md) and [QA-1.6.7](../planning/reports/QA-1.6.7.md).

Older entries below are the development history and keep their original wording.

D8b proves an opt-in mono-source boundary inside the existing mixer with actual JUCE, single advance across shared graph crossfades, explicit source ownership and control-side reclamation. Default/service/offline Engines refuse it; no instrument availability or production service/live-offline parity is claimed. [Exact contract and D8c remainder](spec/2026-11-06-instrument-graph-source.md).

D8a now proves optional expected-generation queue consumption and replacement retention with forced races/guarded SPSC tests. No production caller or audible capability is added; future host must discard/mute on false and implement voice/graph lifecycle. [Contract and remaining D8b gate](spec/2026-11-06-midi-expected-generation.md).

## 1.6.7 D8 dormant DSP checkpoint (2026-11-06)

Real JUCE polyphonic DSP leaf/test executable now provides measured note/envelope/filter/LFO, fixed-voice refusal and bit-identical serialized Handoff/direct sample tests. No production service/graph/instrument playback is wired; the test adapter is compiled out normally and does not solve concurrent generation consumption. D8 remains partial; [precise scope and required production follow-up](spec/2026-11-06-poly-synth-dsp.md). No new audible creator journey or user control claimed.

## 1.6.7 D5 controller-data checkpoint (2026-11-06)

CC/sustain/modulation/expression, pitch bend, channel/poly pressure, program and SysEx7 payload data now use the existing clip model/shared undo through a bounded controller lane and paged event list. Stale forms refuse; projections sort copies, unknown/future data and exact SysEx bytes remain preserved. Plain/protected actual app reopen and lock privacy are tested in D5; no recording, output, instruments, MIDI2/MPE or whole musician journey completion is implied. [Help](help/music/controllers.md), [contract](spec/2026-11-06-midi-controllers.md).

## 1.6.7 D4 data editor checkpoint (2026-11-06)

Data-only note create/select/move/resize/delete/velocity now works through shared music undo/Inspector, a visible tick/pitch grid and paged note list. Plain/protected app save-close-reopen and unknown note/controller preservation have real harness evidence. Playback/recording/instruments remain unavailable; common detached-host integration remains CARRY-5, so D4 overall is partial. [Help](help/music/piano-roll.md), [tutorial](help/tutorials/first-midi-phrase.md), [contract](spec/2026-11-06-piano-roll.md). No whole musician journey or physical4K/screen-reader/other-platform pass is inferred.

## 1.6.7 D3 conversion checkpoint (2026-11-06)

D3j independently reviewed the production lock/logout/quit prerequisite and reproduced the lock boundary with actual security/native/encrypted journal components: native-only packets remain unacknowledged at lock and disappear on service exit. Production MIDI stays hidden; the [decision brief](spec/2026-11-06-midi-lock-decision.md) records the contract-changing remedy requiring owner review and preserves full original acceptance. This is a safety gate, not completed recording. Independent note-editor work can continue.

D3d found and fixes an existing audio recording final-flush bug: the app key was already unavailable through ordinary access when the lock hook tried to pin it. The locked flag still denies ordinary access; only the existing writer receives a synchronous domain-bound final-flush copy. Real security/encrypted-files regressions and isolated Electron/native test-hook backlog recovery cover the corrected ordering. See [safety fix](spec/2026-11-06-recording-lock-flush.md). This does not expose MIDI capture.

D3c adds a dormant single-pass main capture controller with post-await authority checks, native incarnation validation, encrypted fsync-before-ack, bounded stop/drain and retained failure handling. A real native test-hook integration recovers notes/sustain exactly; focused fake-port/real-files tests cover lock/restart/write/ack failure ordering. It is not wired to central project authority or app lifecycle/IPC; production integration and all placement/loop/recovery/UI acceptance remain D3d. See [controller contract](spec/2026-11-06-midi-capture-controller.md).

D3a adds an **unexposed storage checkpoint**: append-only plain/encrypted MIDI journals with file/sequence binding, fsync acknowledgement, explicit interruption status and read-only verified-prefix recovery. D3b adds protocol7 retained native read/ack batches and actual native test-hook timestamps through encrypted journal recovery. Filesystem kill/truncation/key-loss/fault-injection tests cover storage; physical device capture, production authority/lifecycle, project placement and UI remain D3c. This is not a completed MIDI recording feature or a new production migration.

MIDI recording remains **partial / not exposed**. `src/shared/music/midiRecording.ts` converts immutable sample-addressed packets from one pass into existing operation-backed MIDI clips, with FIFO note pairing, controller/sustain/chase, explicit interruption closure, canonical tempo conversion and bounded whole-result refusal. `test/midiRecording.test.ts` covers this pure logic. Production capture/pass mapping, authority/lifecycle, recording UI/overdub/punch/loop/recovery remain3413c. No instrument/playback feature is enabled; current unsupported-MIDI render refusal stays. See the conversion and journal specs for precise boundaries.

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
| C | MIDI device in/out, recording, piano roll, step editor, drum grid, event list, CC lanes, SysEx | partial: versioned note/controller model; bounded callback/output workers with opaque routing, cancel/panic acknowledgement and native clock mapping; explicit input/output setup and encrypted preferences; MIDI recording, track routing UI and editors remain unavailable | 1.6.7 | DAW-D0..D5 | `test/midiData.test.ts`, `test/midiDevices.test.ts`, `test/midiClock.test.ts`, real-service port/callback tests; codex-midi-inputs15/15, codex-midi-outputs16/16 | Windows deterministic virtual input/output/UI tested; physical MIDI and macOS/Linux unverified |
| C | Scale/chord tools, arpeggiators, quantize, humanize, swing, MIDI effects, drum maps, pattern clips | planned | later | later | none | none / all unverified |
| C | Controller mapping, control surfaces, MIDI Clock/MTC | planned | later | later | none | none / all unverified |
| C | MPE, per-note expression, MIDI 2.0 / UMP | planned | later | later | none | none / all unverified |
| C | Standard MIDI file import/export with tempo maps | planned | later | later | none | none / all unverified |
| D | Built-in synth, sampler, drum machine, drum rack, preset browser | planned | later | later | none | none / all unverified |
| D | Sample library browser, slicing, loop detection, key/BPM analysis, tags, packs | partial: browser, tags, favourites, drag, slicing, pack manifest index, Find loop and Apply loop (zone points saved, not played natively), waveform audition with Play/Stop done; key analysis deferred, native loop playback open | 1.6.8 | later | tests + harness codex-sample-browser-drag, -protected, -loop, -audition | partly verified |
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
| H | Export WAV, FLAC, AIFF, MP3 and other licensed formats with metadata | WAV 16/24-bit and 32-bit float: implemented behind `musicStudio` (DAW-B8: File > Export > Mix as WAV…, job, deterministic, real-time = offline at 0 LSB); DAW-D17 cp1: AIFF 16/24 (app-written), FLAC 16/24 and MP3 128-320 kbps (bundled FFmpeg via stdin/stdout into the plain or MMENC2 sink), title tag; stems, sample-rate conversion: planned (follow-up 3459b) | 1.6.5 (WAV) | DAW-B8; DAW-D17 | `test/native/audioRenderNative.test.ts`, `test/audioRender.test.ts`, `test/audioEncode.test.ts`, `planning/app/checks/b8-run.mjs` | WAV verified in the dev build; AIFF/FLAC/MP3 verified by unit tests with real FFmpeg (round-trip, determinism, cancel, encrypted); not yet run through the in-app harness; FLAC header has no total length (pipe), MP3 has no gapless header |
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
