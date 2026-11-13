# PLAN-core-editing-workflow

Agent: Claude
Result: done

Journey status: no creator journeys were run (planning only, no product code). J4 timeline edit is the journey stage this release extends; nothing is claimed as newly passing.

## What
Wrote the task files for release 1.6.17 "Core editing workflow" into `planning/replan/proposed-tasks/1.6.17/` (OWNER SPEED rule: planning tasks propose, the manager places them in planning/queue). Not written to planning/queue because the 37xx prefix range is taken by the old 1.6.13 AI draft and the manager decides placement. `COMMON.md` holds the binding text and the audit result; each task says `Common: COMMON.md` and the manager appends it when placing a file. RELEASE-MAP.md row 1.6.17 updated. PLAN 1.8.0 (4800) already carries the manager note that these items moved here, so I did not change it.

## Audit (grep of src/shared/montage + renderer components; details in COMMON.md)
- Built: rippleRemove, splitClip, slipClip, trimClipStart, moveClips, insertClips, replaceClipSource, fillPanel, freezeFrameAt, setClipSpeed (0.25..4, reverse, freeze); point and range markers with MP4/MKV chapters, `markersCsv`, `markersText`, MarkersPanel.
- Not found by grep (each task re-verifies in checkpoint 1): source monitor, I/O marks with 3/4-point ops, roll/slide, dynamic J/K/L trim, lane lock/sync lock, disabled clip, edit index, match frame, subclips, split edits, burn-in, generators, credits, waveform vertical zoom, per-lane meters, high-fps conform, clip normalize/gate.
- Important: the model is Arrangement > Scene > ScenePanel (lane) > ClipInstance, not a free multi-track NLE; "track" features map to panels and the music track. CE-audit-design fixes that mapping in a spec first (with senior-engineer review of the design).
- Owner 20:14 "marker export" is largely already built (markersCsv/markersText); the task CE-marker-export is small and only adds missing columns/format options.

## Task files (28 task files + COMMON.md; all Lane A)
| File | Id | Covers |
|---|---|---|
| 3799a01 | CE-PQ8-refresh | dependency refresh |
| 3799a02 | CE-audit-design | audit + design spec + senior-engineer review |
| 3799a03 | CE-monitors | source + program monitors, I/O marks (large, Opus, major) |
| 3799a04 / a05 | CE-3pt-core / CE-3pt-ui | insert, overwrite, replace, fit-to-fill |
| 3799a06 | CE-sync-lock | lane lock + sync lock (owner 20:12) |
| 3799a07 / a08 | CE-trim-core / CE-trim-ui | ripple/roll/slip/slide, two-up dynamic J/K/L (Opus UI, major) |
| 3799a09 | CE-match-frame | match frame + reverse match |
| 3799a10 | CE-subclips-ranges | subclips, range markers, YouTube chapters |
| 3799a11 | CE-jl-cuts | one-click J/L cuts (Opus, major) |
| 3799a12 | CE-disable-clip | disable clip |
| 3799a13 | CE-edit-index | edit index |
| 3799a14 | CE-burn-in | burn-in on export |
| 3799a15 / a16 | CE-generators / CE-credits-roll | leader, bars+tone, mattes; rolling/crawling credits |
| 3799a17 | CE-waveform-meters | waveform zoom + per-lane meters (owner 20:12) |
| 3799a18 | CE-slowmo-conform | high-fps conform (owner 20:12) |
| 3799a19 | CE-clip-normalize | per-clip normalize + noise gate (owner 20:14) |
| 3799a20 | CE-marker-export | marker export cue list (owner 20:14) |
| 3799a21 | CE-entry-points-design | Quick/Story/Timeline mockups, owner sign-off before build |
| 3799a22 | CE-keyboard-first | keyboard-first pass + shortcut sheet |
| 3799a23 | CE-help-demo-i18n | PQ-4 help, PQ-3 i18n, PQ-7 demo, tutorial |
| 3799a24 | CE-debt | MT-1/MT-3 debt item |
| 3799a90 / a95 / a98 / a99 | REVIEW, QA, PREP, R-release | gates (R-release goes to queue-hold until PREP is done) |

Dependency order: a01 > a02 > (a03, a06, a12, a14, a15, a17, a18, a19 in parallel after a02) > a04 > a05; a06 > a07 > a08, a11; a03 > a09, a10 > a13, a20; a15 > a16; all > a22 > a23 > a24 > a90 > a95 > a98 > a99.

## Decisions made (Codex decision rule: safest option)
- Files go to proposed-tasks, not queue (prefix collision, manager places).
- Entry points: design only with owner sign-off; the build task is created held by CE-entry-points-design. This is the one owner-authority item (new navigation concept); it does not block the release.
- Slow-motion conform needs speeds below the 0.25 clamp: allowed only through an explicit optional conform flag; the normal speed range is unchanged.
- Default shortcuts in a05/a08 are proposals; G4 keymap migration for user-customised keys is a checkpoint of CE-keyboard-first.
- Patent: every task has a `Patent:` line; CE-trim/J-L/3-point use generic forms; no trackless spine, anchor lanes or hover skimming.
- Size: 17 build tasks is above the ~8 split guideline. Proposed split for the manager: 1.6.17a = a01-a13 + a22; 1.6.17b = a14-a20 + a23-a24 with its own gates. Not applied, RELEASE-MAP keeps one 1.6.17 row.

## Readiness check
No new engine, process or project format; new optional clip/panel fields only, versioned, ignored by older builds; every task reuses the op layer, command registry, shared components. Text layout stays on existing rendering (G-TEXT).

## Tests
None run (planning only; no source changed).

## Not done / follow-ups
Task files have not been placed into planning/queue and not been compared with queued 1.6.16 numbering; the manager should place them and decide the split above.
