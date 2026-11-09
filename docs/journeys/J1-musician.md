# J1 — Musician

D4 composition-preparation subflow: data-only piano notes/velocity now have an app-harness plain/protected save-close-reopen exercise and [tutorial](../help/tutorials/first-midi-phrase.md). This is not MIDI recording, audible instrument production or a completed journey stage; the stage statuses below remain conservative. Detached common-host, physical4K and assistive-technology evidence remain outstanding.

**DAW-D18 run (2026-11-09, Windows, this PC):** stages 1, 2 (test inputs), 3 (basic) and 8 (basic) ran as one scripted journey in the real app, plain and PIN-locked/encrypted: `planning/app/checks/daw-d18-journey.mjs` (40/40 and `--protected` 45/45; results in `planning/app/shots/daw-d18-journey*.json`). Save, graceful quit and relaunch twice: same file, identical music-section hash, Music Studio opens directly on the same page. Times (s, from first launch): new project 11, MIDI take 15, audio take 18, edits 25, stems+WAV 35, saved 38, reopen+FLAC 52, reopen+MP3 66. Crashes 0, data loss 0; workarounds: none in the UI (the harness answers file dialogs and drives the test audio clock). Limits: no physical interface/controller, no instrument fader/pan, no plugins, no LUFS/true-peak targets, no archive package.

**DAW-D18b run (2026-11-09, same PC):** the instrument (MIDI) strip now has a fader and pan. The journey sets it to -6 dB / R20 and renders the stems again: the MIDI stem's L+R power peak drops 5.94 dB (pass band 6 ± 0.2; left -7.5 dB, right -4.8 dB, the -3 dB constant-power pan law). The values survive save and two relaunches (same hash). Results: `daw-d18-journey.mjs` 44/44 and `--protected` 48/48. Times (s, from first launch, plain run): new project 11.1, MIDI take 15.1, audio take 17.8, piano-roll edit 21.0, audio strip mixed 24.8, MIDI strip + second stems 41.1, Mix as WAV 44.7, saved 47.4, reopen + FLAC 61.9, reopen + MP3 75.8. Protected run: saved 48.7, reopen + FLAC 81.6, reopen + MP3 113.0 (each relaunch waits for the PIN). Busy-UI capture soak (`daw-d18-busy-capture.mjs`, real-time null clock, 2 inputs, 30 s): Music Studio pages switched every second and the window's main thread was blocked for 150 ms twice a second (56 blocks). Result: 0 lost frames, 0 dropped, 0 xruns, both inputs 1,455,360 frames (30.32 s captured in 30.12 s wall time), two equal clips placed. Page-switch latency: 28 switches, median 8 ms, p95 12 ms, max 12 ms. Plugins restored: not applicable (no plugin hosting in 1.6.9).

### Tested on

Only the first row was tested. Every other row is untested, and nothing on this page claims it works there.

| Area | Configuration | Status |
|---|---|---|
| This PC | Windows 11 Home 10.0.26300; Intel Core i9-10900K (20 threads), 32 GB RAM, NVIDIA GeForce RTX 4080; monitor Odyssey G95SC (5120 x 1440); app window 1366 x 768 for the journey and soak (display scaling not recorded) | **tested** (journeys above, 2026-11-09) |
| Audio path on this PC | Test clocks of the audio service: manual null clock (journey takes) and the real-time null clock (busy soak), 48 kHz, 256-frame blocks, 2 test inputs. Default output: Odyssey G95SC (NVIDIA High Definition Audio, WASAPI), opened at 44.1 and 48 kHz with 256 and 512 requested (the device gave 480 frames, output latency 10.9 ms / 10 ms) in the native suite | **tested** (test inputs only, no microphone or instrument signal) |
| MIDI input on this PC | On-screen keyboard (`mm-screen-keyboard`) | **tested** |
| Physical audio interfaces (USB / Thunderbolt, ASIO, multi-input) | — | untested |
| Physical MIDI controllers (USB keyboards, pads, DIN via interface) | — | untested |
| Other Windows builds (Windows 10, other Windows 11 releases) | — | untested |
| High-DPI hardware (125 / 150 / 200 % scaling on a physical display) | — | untested |
| Laptops, low-end or integrated-GPU machines | — | untested |
| macOS | — | untested (not a supported platform in this release) |
| Linux | — | untested (not a supported platform in this release) |

Current source/CHECKLIST/release availability audit,2026-11-06. Runtime stage status: **not run as a complete journey**. Follow README save/close/reopen/hash/security rules for every stage. Availability is not a passing result.

| Stage | Earliest milestone / dependency | Current availability | Exact stage acceptance | Audit evidence / gap |
|---|---|---|---|---|
| 1. New song | 1.6.5 | available | Create Music project with named tracks,tempo/signature; save/reopen identical source/track ids and tempo map. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | shared/music/model.ts; NewMusicDialog |
| 2. Record instruments/vocals | 1.6.6 basic;1.6.7 protected placement/compensation | partial | Record two declared inputs, Stop safely, place usable clips; verify exact captured sample/channel counts and safe quit/lock recovery; no lost takes. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | QA-1.6.6b recording/protection evidence; protected placement unavailable |
| 3. Mix and master | 1.6.12 | partial | Apply real routing/processors, compare target LUFS/true peak, export/reopen WAV/stems; one-action undo and no omitted unsupported settings. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | 1.6.6 gain/pan/mute/solo/WAV only; advanced controls hidden |
| 4. Import camera footage | 1.6.3 existing | available | Import owned footage into same project, preserve music section and source hashes; save/reopen retains footage and music. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | montage/project model; released import path |
| 5. Sync/edit music video | 1.6.12 Combined | not yet | Use shared AV transport and sync points; edit without copying/converting project; output frames/audio align within declared parity tolerance. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | Combined view registration is not synchronized export completion |
| 6. Cover artwork | 1.7.2 Image core | not yet | Create editable cover from owned chart/photo, compare/export, reopen layers with correct colour and no source overwrite. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | Image core PLAN4500 |
| 7. Vertical promo variants | 1.8.4 linked variations;basic export earlier | partial | Derive vertical promo from master, preserve deliberate overrides after master edit, export matching safe zones/captions; save/reopen variant relationships. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | Current output presets do not establish linked inheritance |
| 8. Export/archive/reopen | 1.6.6 basic save/WAV;1.8.21 full package | partial | Save/export basic song and reopen same content; full archive must verify portable dependencies,retained outputs and fresh isolated reopen without original absolute paths. Then save/close/reopen, compare canonical content/source/output hashes, and record time/crashes/data loss/workarounds/UX/budgets. | project save exists; full package/complete journey not established |

Fixtures: manifest stereo marker PCM/chart/script for deterministic plumbing; add hashed reviewed realistic material appropriate to each stage. A stage needing unavailable input hardware, licence, future engine or missing fixture stays partial/not-run and is never mocked. Explicit publication/broadcast stages require separately authorized safe endpoints; documentation does not send anything.

Evidence baseline: docs/CHECKLIST.md, docs/RELEASE-1.6.6.md, planning/reports/QA-1.6.6b.md, current shared/music/model and workspaceMode plus relevant current PLAN overrides. Historical checklist x-marks may describe pure models or partial UI; limitations in release notes/QA win over inferred complete workflows.
