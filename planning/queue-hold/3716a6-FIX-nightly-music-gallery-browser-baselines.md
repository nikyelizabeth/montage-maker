# Task
Status: ready
Model: sonnet
Agents: claude,cursor
Id: FIX-nightly-music-gallery-browser-baselines
Release: 1.6.13
Lane: A
Size: small
Depends: QA-1.6.12
Owns: planning/app/baselines for music, gallery, browser rows only; planning/reports/FIX-nightly-music-gallery-browser-baselines.md
Must-not-touch: unrelated features; stable install
Patent: none known
Tests: qa:ui -- --matrix=nightly

# Goal
Clear the 58 medium nightly visual fails from planning/reports/qa-ui-1.6.12.md (music panel non-pr themes, gallery 1366/3440, browser 1366@150).

## Checkpoints
1. Read the diff shots; confirm each is the deliberate layout change, not a regression. Unexplained diff = fix the UI instead.
2. Refresh only those rows, run `node planning/app/restore-baselines.mjs`, re-run nightly. Done when no medium visual fails remain for these surfaces.

## Manager decisions
- Browser real-clicks stays ENVIRONMENT-BLOCKED.
