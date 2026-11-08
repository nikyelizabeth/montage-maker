## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-combined-fixture)
Done: fixture (scripts/fixture-demo.mjs --kind combined, already existed), harness ux-combined-fidelity-shot.mjs, combined.png, FIDELITY-GATE line, typecheck, npm test, build
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-combined-fixture
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: Combined Studio components (CombinedWorkspace / combined axis, shared AdvancedView + Arrangement used by Combined) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-08 01:58 PT of planning/reports/fidelity/combined-app.png vs planning/designs/concept/Combined.png (v2) + CombinedV3.png: Combined is the Video editor with a SEPARATE Music editor stacked under it (two toolbars, two overviews, two rulers, two header styles). The board is ONE unified timeline on one time axis. FAIL on every region. This task owns ONE region.
Rules: reuse what Video and Music already built (studio bar, panels, Playhead, OverviewStrip, Meter/Fader, Mirage counter, track headers); tokens only; never remove a feature (uiReachability must pass); no fake data (no backing feature -> hidden, MISSING + task id). Work through all checkpoints in this session; read big files with Grep + offset/limit only. If a follow-up is unavoidable name it <this prefix>a. git add -f planning files.

## Goal
A seeded Combined fixture so the shot is comparable: a project with 6-8 real video clips (thumbnails from the existing generator, not flat green), a song (audio file) with 3-4 stems or tracks, markers for song sections (Intro / Verse 1 / Chorus 1 / Verse 2 / Chorus 2), a title clip and lyrics/captions if the model supports them. Harness `ux-combined-fidelity-shot.mjs` opens it and shoots. Do this first; the other Combined tasks use it.

## Finish
Harness shot 1440x900, recompose planning/reports/fidelity/combined.png (app left, Combined.png right), tick the region in FIDELITY-GATE.md (Combined), typecheck, full npm test, build.
