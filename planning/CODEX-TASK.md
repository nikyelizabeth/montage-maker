## STATE (updated 2026-11-13 by Claude)
Last commit: see CODEX-LOG.md PLAN-core-editing-workflow line
Done: all checkpoints (28 task files + COMMON.md in planning/replan/proposed-tasks/1.6.17/, report planning/reports/PLAN-core-editing-workflow.md, RELEASE-MAP row updated)
Next action: manager places the proposed tasks into planning/queue and decides the 1.6.17a/b split
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: PLAN-core-editing-workflow

## Goal
Owner 2026-11-12 19:24 PT: move the core video EDITING workflow earlier, as release 1.6.17 (owner renumbering 2026-11-12), after AI foundation 1.6.16 and before colour 1.6.18. Write the queue task files for a "Core editing workflow" release (planning only, no product code), taking these items OUT of PLAN 1.8.0 (4800, mark them moved there):
source/program monitors + three/four-point editing (insert, overwrite, replace, fit-to-fill); trim mode (two-up dynamic J/K/L ripple/roll/slip/slide); match frame + reverse match; subclips + range markers (YouTube chapters); one-click J/L cuts; disable clip; edit index; burn-in on export; generators; waveform zoom; keyboard-first editing pass (all of the above fully keyboard driven).
Also plan the "editor entry points" design task (see roadmap/ADDENDUM-SUITE-GAPS-2026-11-12.md, owner 19:24): mockup first, owner sign-off required before build.

## How
Audit code first (ripple delete, track lock, insert/overwrite already exist). One task per 1-3 hours, acceptance + tests + in-app real-click checks + UIREVIEW per UI task. Version number: next free after 1.6.13 (update planning/roadmap/RELEASE-MAP.md; renumber later unstarted milestones' labels only). End with QA/prep/release gate files. Report planning/reports/PLAN-core-editing-workflow.md.

## Owner 2026-11-12 20:12 PT (studio gaps): also plan
- Sync lock on tracks (ripple/insert keeps other tracks in sync).
- Slow motion conform for high-frame-rate clips (60/120/240 fps -> project rate).
- Per-track audio meters in the video timeline.
Licence-free only (own code / permissive).

## Owner 2026-11-12 20:14 PT (studio gaps round 4): also plan
- Per-clip loudness normalize + noise gate (one click, offline parity).
- Marker export (CSV/text) for cue lists and client notes.
Licence-free only.
