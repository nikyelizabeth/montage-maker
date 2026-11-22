# Task

Status: queued
Agents: cursor,claude
Model: haiku
Id: PLAN-1.8.28
Owns: planning/replan/, planning/queue/ (new task files only), planning/reports/

## Goal
Write the queue task files for release **1.8.28 DJ Studio** (planning only, no product code): DJ-1..DJ-7 (and any later DJ-x rows) in planning/roadmap/ADDENDUM-DJ-STUDIO-2026-11-07.txt. Owner approved 2026-11-07 01:49 PT.
File names: tasks `5899zzzA-...` to `5899zzzT-...` (capital letters keep them after this file and before 5900), review `5899zzzW-REVIEW-1.8.28.md`, gates `5899zzzX-QA-1.8.28.md`, `5899zzzY-prep-1.8.28.md`, `5899zzzZ-R-release-1.8.28.md` (Kind: release, Version: 1.8.28). Split into slices if > ~8 feature tasks and update planning/roadmap/RELEASE-MAP.md; 1.9.0 (5900) stays after it.

## How
Same rules as the other PLAN files: audit/reuse; numbered checkpoints with "done when" tests (deterministic audio fixtures, real native service, beat-accurate timing tests); Model: haiku by default, sonnet for real-time audio, stems model integration, hardware protocols; PQ-3/PQ-4 tasks; three platforms; licence check for every library/format; deferral rule (streaming services deferred). Report planning/REPORT.md listing every task and the DJ items it covers (100%).

Owner 01:56 PT: also DJ-8..DJ-19 from the addendum (waveforms, phrase detection, auto-DJ, loop recorder, vinyl controls, DVS with own decoder, set safety, external mixer mode, library health, tracklist export, Link/MIDI clock, karaoke/lyrics). This release will need slices.


New studio UI must follow roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md: shared component library, command/toolbar/panel/inspector registries, feature inventory updated, qa:ui passes.

Visual target (owner 2026-11-07): planning/designs/concept/DJ.png - the studio this plan creates must look like this board (Mirage top bar, tokens, shared components). Never fake data; hide what is not built.

Also (owner 2026-11-07 18:13 PT, ADDENDUM-STUDIO-CONSISTENCY-2026-11-07.md): DJ: key-match wheel, suggested next, export set to video; use the shared top bar, status strip and Inspector shell (SU-1..3).

Visual target update (owner 18:21 PT): use the studio VERSION 2 boards (planning/designs/concept/<Studio>V2.png) - see the README there.

Round 2 (owner 18:25 PT, ADDENDUM-STUDIO-CONSISTENCY-2026-11-07.md): DJ practice mode. Board: designs/concept/<Studio>V3.png.

Round 3 (owner 18:26 PT, ADDENDUM-STUDIO-CONSISTENCY-2026-11-07.md): DJ per-deck stems (licence-compatible model) + send set to Live.

Round 4 (owner 18:29 PT, ADDENDUM-STUDIO-CONSISTENCY-2026-11-07.md): DJ smart playlists, beatgrid editor, recording + tracklist, sampler pads, booth output.

Round 5 visual (owner 18:33 PT, boards *V5.png): DJ album-art platters + frequency-coloured waveforms.

Round 6 (owner 18:43 PT, reference screenshots; ADDENDUM-STUDIO-CONSISTENCY-2026-11-07.md): DJ layout per designs/concept/DJV6.png (FX bar, frequency-coloured overviews, decks with named hot cues/stems/loops, mixer, library with smart crates). Supersedes earlier DJ boards.

Interchangeable studios (owner 19:23 PT, planning/roadmap/PLAN-INTERCHANGEABLE-STUDIOS-2026-11-07.md): this studio implements the studio contract, stores its data as a show-file section and reads/writes cue tracks (Concert / Theatre modes when Lighting + Stage exist).
