# Task

Status: queued
Model: haiku
Id: PLAN-1.6.10

## Goal
Write the queue task files for release **1.6.10 DAW mastering + music/video as one production** (planning only, no product code). Sources: `docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt` (all of it; it is authoritative for the DAW), `docs/roadmap/feature-inventory.csv` row DAW-F (+ DAW-G, DAW-OVERLAP), `docs/roadmap/DAW-TRACEABILITY-2026-11-04.md`, `docs/ROADMAP.md`, the previous DAW release's report and ADR.

## Scope
Mixing/mastering: LUFS/true-peak/phase meters, mastering chain, dither/SRC, reference A/B, exports WAV/FLAC/AIFF/MP3 + stems + MIDI. Combined projects (addendum section 3 and 0B): Add video to this music project / Create synchronized music video / Attach or create Music Studio session for this video / Use this song in Montage - nondestructive, reversible, both directions; live link vs cached mix vs frozen stem shown clearly; shared AV transport contract with drift correction; sync playback, scrub and monitor video while recording; beat/downbeat markers and cut-to-beat for panels/transitions (reuse/merge old K7 criteria from planning/queue-hold/0510-9a07-K7-beat-sync.md without dropping any line); music-driven visual modulation; lyric timing; tempo-change anchoring rules; Combined Production workspace preset (multi-monitor); Preview/export AV sync parity tests; journeys 3, 4, 6, 7.

## How
1. Audit what exists (code, CHECKLIST, earlier DAW releases); add only what is missing; reuse docking, Inspector registry, Library, Player, jobs, ops/undo, encryption, theme tokens.
2. One task per 1-3 hours of work, each with goal, acceptance criteria (from the addendum, copied, not paraphrased away), tests (deterministic fixtures for timing), in-app checks, security notes. Never mark a mock as done; keep unfinished parts behind the `musicStudio` flag or labelled.
3. If the release is too big (> ~10 tasks or high risk), split it into consecutive releases WITHOUT touching published versions: write the extra release's tasks after this one's gate is passed by renumbering only unpublished later PLAN files (+1 to their versions, consistently in planning/queue and docs/roadmap), and record it in docs/ROADMAP.md.
4. File names `planning/queue/3610-...` to `3690-...` (4-digit, ASCII; Status: queued, Model: sonnet, Id, Goal, Rules like the 1.6.2 task files).
5. Gates: `3697-QA-1.6.10.md` (qa-engineer + senior-engineer, addendum section 7 criteria that apply, journeys from section 0D that apply, release blockers: recording loss, encryption leakage, plugin security, corrupt projects; platform results labelled tested vs unverified), `3698-prep-1.6.10.md`, `3699-R-release-1.6.10.md` (Kind: release, Version: 1.6.10; publishes automatically after the gate passes).
6. Update `docs/roadmap/DAW-TRACEABILITY-2026-11-04.md` with each task file next to the requirements it covers. Write `planning/REPORT.md`. Commit only the docs/roadmap change (`Docs: plan 1.6.10`).

Owner principle 03:50 PT (planning/roadmap/ADDENDUM-WORKSPACES-2026-11-04.txt): ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK. Music data is an optional section of the same project (SH1b); any project can gain music or video at any time; switching workspaces while recording/rendering follows docs/spec/2026-11-04-workspace-lifecycle.md (never stops or discards a recording, never corrupts plugin state, never disturbs exports); independent video and music timelines with synchronized transport, tempo map and sample/frame conversion in Combined. Copy these as acceptance criteria into the tasks you write.

Architecture addendum (owner-approved 2026-11-04 16:27; read planning/roadmap/ADDENDUM-ARCH-2026-11-04.txt and docs/spec/2026-11-04-timing-model.md / 2026-11-04-rendering-architecture.md once they exist): mix-path migration step 2: in Combined projects the audio service is the clock master (video follows latency-compensated position) and Combined preview audio + export mix are rendered by the service, behind a flag with parity tests and the old path as fallback; beat sync / cut-to-beat read ARCH-2 analysis tracks. Keep the FFmpeg video pipeline; no GPU compositor.

Model choice (owner 2026-11-04 16:42): give each generated task Model: haiku by default; use Model: sonnet only where necessary: native C++ / real-time audio thread code, the audio-service protocol, plugin hosting/scanning, recording-loss risks, security/encryption/protected media, project data migration, release-blocking QA tasks, and any task that previously came back partial on haiku. End each release with a sonnet review task (before QA) that checks the haiku tasks of that release.

Commit rule (planner 17:08): when the task is done, commit your work on develop with a message in the style of git log ("<release> <area>: <Id> ..."), after the relevant tests pass. Never leave finished work uncommitted.
For PLAN tasks: your own output is planning files (not committed); put the commit rule above into every task file you generate.

Scalability/formats/AI (owner 2026-11-04 17:41; planning/roadmap/ADDENDUM-SCALE-FORMATS-AI-2026-11-04.txt): surround master bus with 5.1/7.1 export; reserve an object-audio model (objects, beds, positional automation) for future immersive work; no Dolby features or names.

Immersive audio (owner 2026-11-04 17:43; planning/roadmap/ADDENDUM-IMMERSIVE-AUDIO-2026-11-04.txt): surround panner (2D ear-level, 3D with height for layouts that have it) with automation; master bus in any registered layout; monitoring section (speaker map, per-speaker trim and delay, bass management); documented downmix/upmix with originals preserved; multichannel export (WAV/RF64, channel masks where possible plus layout metadata); object-audio model reserved in the project format. Binaural monitoring, object authoring, ADM BWF and calibration tools belong to a later dedicated immersive release; licensed Dolby functions only after a licence.

Track B (owner 2026-11-04 18:27): read planning/roadmap/ARCHITECTURE-READINESS.md (docs/spec/architecture-readiness.md once copied) before planning; add a short "Readiness check" to your report; record new constraints/extension points there; do not create new engines, task groups or releases without owner approval.

Platform quality (owner 2026-11-05 22:12; planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt): verify PQ-2 versioning/backups is complete before Combined projects ship (QA blocker if not). Write PQ-4 onboarding/help foundation tasks 3680-3689: first-run welcome, licence-clean sample projects, local searchable help panel (F1), "What's new"; plus i18n extraction for areas touched (PQ-3).
Platforms (owner 2026-11-05 22:15): Linux and macOS ship with every release from 1.6.8 (PQ-5); each task's acceptance covers all three platforms or labels a platform gap honestly; QA gates each platform's artifacts.

New features (owner 2026-11-05 22:19; planning/roadmap/ADDENDUM-FEATURES-2026-11-05.txt): write tasks for NF-6 key/chord/tempo detection (on the shared analysis cache).

Suite-first order (owner 2026-11-06; planning/roadmap/OWNER-REORDER-2026-11-06.txt): combined projects change the project model and 1.6.19 changes it again soon after: QA-1.6.10 must include project-migration tests (old projects open, atomic migration with backup, newer-version refusal).

Mixer and audio (owner 2026-11-06 02:10; planning/roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt): also write tasks for MX-6 built-in channel strip with mid/side and sidechain (sonnet, DSP), MX-7 multiband compressor (sonnet), MX-8 mixer snapshots/mix versions, MX-9 platform loudness targets, MX-10 dialogue/music/effects buses and DME stems.

Music extras (owner 2026-11-06 02:12; planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt): also write tasks for MU-4 loop/one-shot library (on-demand, licence-clean) and MU-9 stem/project exchange package, plus PQ-7 demo project.
