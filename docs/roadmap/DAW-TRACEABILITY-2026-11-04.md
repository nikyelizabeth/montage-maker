# DAW v2 addendum: traceability (2026-11-04)

Source: `ADDENDUM-DAW-v2-2026-11-04.txt` (owner, 03:40 PT). This is the only DAW addendum the planner received; the "earlier DAW addendum" it mentions never arrived, so v2 is treated as complete. It is additive: every earlier roadmap item, inventory row and held task stays.

## Engineering decisions (documented, reversible)

1. **Project kinds are capabilities on one shared project container:** `kinds: video | music | video+music`. If the field is absent the project is video, so old files are unchanged.
   - Why: no duplicate assets, one encryption and save format, nondestructive promotion in both directions.
   - Music and video keep separate sub-documents with their own undo scopes.
2. **No fake DAW UI.** Until the engine ships (1.6.5), every music entry point sits behind the `musicStudio` flag (off). Extension points and internal design primitives are built in 1.6.2.
3. **Default startup for existing users stays "Restore last session".** Home shows when nothing is restored, and from File > Home.
4. **Brand: Montage Mirage, display strings only.** All identifiers, paths, updater feed, installer names, profile directories and crypto contexts are unchanged.
5. **The audio engine runs as a native out-of-process service with IPC.** The audio thread never depends on the renderer or the video Preview clock. The engine choice comes from an ADR in 1.6.5:
   - licence terms are read from the official sources at the time;
   - no copyleft that would bind the proprietary app;
   - a paid licence, if needed, is recorded and bought later (owner decision 9).
6. **Release placement.** The DAW goes right after the advanced player (1.6.4), as 1.6.5–1.6.9. It reuses the Library, Player, docking and Inspector work from 1.6.2–1.6.4. Everything later shifts by +5; the final release is now 1.6.25. No published version is affected.
7. **The old audio features stay in 1.6.20**, with every acceptance line unchanged: A1–A4 (envelopes, noise reduction, voice-over, crossfades/SFX), K7 (beat sync), K8 (auto-ducking) and ElevenLabs. They are built on the shared DAW services, not a second audio stack. K7's criteria are also used in 1.6.9 for cut-to-beat.

## Requirement → work item → release

| Addendum section | Work item(s) | Release |
|---|---|---|
| 0A Home, startup choices, startup preference, restore, privacy | SH1 (2035) | 1.6.2 |
| 0A/0C context-aware menus, toolbars, command palette, responsive navigation, universal places | SH2 (2037), UI2 (done) | 1.6.2 |
| 0B project kinds and lifecycle (model) | SH1 | 1.6.2 |
| 0B linking actions, live link / cached mix / frozen stem, clocks | DAW-F | 1.6.9 (clocks foundation in 1.6.5) |
| 0C workspace presets: Music / Video / Combined | SH2 (model; Video live), DAW-B (Music), DAW-F (Combined) | 1.6.2 / 1.6.5 / 1.6.9 |
| 0C Quick Music templates and guided flow | DAW-B/DAW-D planning tasks | 1.6.5–1.6.7 |
| 0C Library and Player as shared services; no surprise project creation | SH1, MP1, MP2, UI6 | 1.6.2 |
| 0C brand | BR1 (2167) | 1.6.2 |
| 0D journeys 2, 5 | 1.6.2 QA (2170) | 1.6.2 |
| 0D journey 1 | DAW-B partial, DAW-D complete | 1.6.5 / 1.6.7 |
| 0D journeys 3, 4, 6, 7 | DAW-F QA | 1.6.9 |
| 1.2 docking registry for DAW windows | UI13 (2160, appended) | 1.6.2 |
| 1.3 Inspector selection-kind registry | UI7a (2040, appended) | 1.6.2 |
| 1.6 track header, channel strip, meters, clip canvases, musical ruler | SH3 (2165), internal only | 1.6.2 |
| 2A projects and arrangement | DAW-B, DAW-C | 1.6.5–1.6.6 |
| 2B recording and devices | DAW-B (devices), DAW-C | 1.6.5–1.6.6 |
| 2C MIDI | DAW-D | 1.6.7 |
| 2D instruments and samples | DAW-D | 1.6.7 |
| 2E mixer, effects, automation | DAW-C (base), DAW-E (automation, PDC) | 1.6.6 / 1.6.8 |
| 2F plugin hosting | DAW-E | 1.6.8 |
| 2G precision and vocal editing | DAW-C (edits), DAW-E (stretch, pitch, comping) | 1.6.6 / 1.6.8 |
| 2H mixing, mastering, delivery | DAW-F | 1.6.9 |
| 3 music + video as one production | DAW-F | 1.6.9 |
| 4 architecture (engine ADR, IPC, real-time safety, cross-platform) | DAW-B | 1.6.5 |
| 5 commercial (Free/Pro matrix, licences, SBOM, optional packs) | Each DAW gate; LIC-* | 1.6.5–1.6.9 / 1.7.x |
| 6 workstreams A–G | A = 1.6.2; B–F = 1.6.5–1.6.9; G = every DAW gate + 1.6.25 | — |
| 7 acceptance gates | DAW QA gates; final coverage in PLAN-1.6.25 | — |

## 1.6.5 DAW foundation: task files (planned 2026-11-04)

Queue files in `planning/queue/` (planning/ is not versioned; this table is the permanent record). Status of each requirement is tracked in `docs/DAW-FEATURE-MATRIX.md` (created by 3210).

| Task file | Id | Covers (addendum section) |
|---|---|---|
| `3210-DAW-B0-engine-adr.md` | DAW-B0 | 4 engine evaluation, licences (JUCE, Tracktion, VST3/ASIO SDK, others), copyleft rule, paid-licence prerequisites (owner decision 9), 5 Free/Pro and SBOM/notices, 7 feature matrix, engine boundary and security rules |
| `3220-DAW-B1-audio-service-ipc.md` | DAW-B1 | 4 native out-of-process service, typed validated IPC, crash/restart, headless tests, packaging and cross-platform build plan; 0B video-only works without the engine |
| `3230-DAW-B2-devices-diagnostics.md` | DAW-B2 | 2B device setup and diagnostics (ASIO/WASAPI first; CoreAudio/ALSA/JACK/PipeWire planned, untested), disconnect recovery |
| `3240-DAW-B3-rt-command-queue-graph.md` | DAW-B3 | 4 real-time safe command queue, snapshots, underrun reporting, minimal graph, sample-accurate start, restart rebuild |
| `3250-DAW-B4-timebases-tempo-map.md` | DAW-B4 | 0B clocks; 2A tempo map, time signatures, anchoring modes; 3 transport/timebase contract (samples, bars/beats/ticks, frames/timecode, offsets); deterministic fixtures |
| `3260-DAW-B5-music-project-model.md` | DAW-B5 | 0B project model on SH1b, no asset duplication, undo scopes, autosave/recovery, migrations, unknown-data preservation |
| `3270-DAW-B6-new-music-project.md` | DAW-B6 | 0A/0C New Music Project, starter arrangement, device status, startup preference; journey 1 (start) |
| `3280-DAW-B7-audio-tracks-playback.md` | DAW-B7 | 2A audio clips, waveform cache, playback; 4/security protected media with no plaintext temp; journey 1 (play) |
| `3285-DAW-B8-offline-wav-render.md` | DAW-B8 | 2H offline render WAV (deterministic, equals real time); jobs; protected destinations; other formats planned for 1.6.9 |
| `3290-DAW-B9-music-studio-workspace.md` | DAW-B9 | 0C Music Studio preset, 1.2 docking, 1.3 Inspector kinds, 1.6 SH3 primitives in use; Arrangement, Transport, Mixer-lite; shortcut scope |
| `3295-DAW-B10-journey1-partial.md` | DAW-B10 | 0D journey 1 (create, play, render, reopen), failure drills, flag decision, video-only regression (journey 2) |
| `3297-QA-1.6.5.md` | QA gate | 7 criteria that apply; journeys 1, 2, 5, 6, 7 slices; release blockers; platform tested vs unverified |
| `3298-prep-1.6.5.md`, `3299-R-release-1.6.5.md` | prep, release | Version 1.6.5, automatic release after the gate |

Owner principle 03:50 PT (one project, many workspaces, no loss of work) is copied into the acceptance criteria of 3250, 3260, 3270, 3280, 3285, 3290 and 3295.

Not in 1.6.5 (stays `planned` in the matrix): recording, takes and comping, clip split/slip/stretch (1.6.6, DAW-C); MIDI and instruments (1.6.7); VST3 and plugin scanning (1.6.8); FLAC/MP3/stems, mastering, Combined music+video, journeys 3 and 4 (1.6.9). Size: 11 task files (two are small: the docs-only ADR and the journey test) plus 3 gates; if 3290 or 3295 return partial, move them to a follow-on release by renumbering only unpublished later PLAN files.

## Release map after this addendum

| Release | Content |
|---|---|
| 1.6.1 | In release (GitHub outage retries) |
| 1.6.2 | UI cleanup, basic player, Home/project types, context navigation, music primitives (internal), brand |
| 1.6.3 | Essential editing |
| 1.6.4 | Advanced player |
| 1.6.5 | DAW foundation |
| 1.6.6 | DAW recording, audio editing, mixer |
| 1.6.7 | DAW MIDI and instruments |
| 1.6.8 | DAW plugins and precision editing |
| 1.6.9 | DAW mastering and music + video |
| 1.6.10 | Documents |
| 1.6.11 | Live capture |
| 1.6.12 | AI Enhance foundation (+ local AI if low risk) |
| 1.6.13 | AI Enhance advanced |
| 1.6.14 | Connect: Explorer |
| 1.6.15 | Connect: Chrome |
| 1.6.16 | Local AI, or advanced timeline part 1 |
| 1.6.17 | Advanced timeline |
| 1.6.18 | Colour |
| 1.6.19 | Motion and Effects Library |
| 1.6.20 | Audio and ElevenLabs (on the DAW services) |
| 1.6.21 | Captions and templates |
| 1.6.22 | Compositing |
| 1.6.23 | Export and delivery |
| 1.6.24 | Project management |
| 1.6.25 | Performance, accessibility and final coverage of every inventory row, held task and addendum line |

Licensing and commercial work stays in 1.7.x.

## Owner addendum 03:50 PT: one project, multiple workspaces
`ADDENDUM-WORKSPACES-2026-11-04.txt`. This supersedes decision 1 above: there is no rigid kind. Any `kinds` field is derived from content and never blocks a workflow.

| Point | Work item |
|---|---|
| 1, 2, 6 | SH2 (2037) switcher and per-workspace layouts; UI13 (2160) layouts with detached windows and monitors |
| 3, 4, 5, 7, 11, 12 | SH1b (2036) model, derived kind, empty states, save/undo/autosave, migrations |
| 8 | DAW 1.6.5 (timebases) and 1.6.9 (Combined sync) |
| 9 | SH1 / SH1b no-project mode |
| 10 | SH1b lifecycle spec (`docs/spec/2026-11-04-workspace-lifecycle.md`); recording parts in DAW 1.6.6 / 1.6.9 |
| 13 | All of the above, built on SH1 rather than rebuilt; QA checks in 2170 |
