# Task

Status: queued
Model: sonnet
Id: UX-visual-polish-v5-surfaces-shots
Release: 1.6.9
Lane: A
Size: medium
Depends: UX-visual-polish-v5-surfaces
Owns: src/renderer (Home, Player, Browser views; shared tokens), planning/app/checks, planning/reports
Must-not-touch: native/, export pipeline, project data format

## Goal
Finish cp4 of UX-visual-polish-v5-surfaces (see planning/reports/UX-visual-polish-v5-surfaces.md "Not done").

## Checkpoints
1. Harness screenshots of Home, Player (queue stripes/glow) and Browser Private tab in EVERY theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) vs HomeV5/PlayerV5/BrowserV5 PNGs. Done when: shots exist, Private tab edge visible in each theme, difference table in the report.
2. Fix in-scope differences found (real project frame on Home cards only if real thumbnails exist; no fake data). Done when: re-shot, typecheck + related tests pass.
3. Player ambient glow from the video and Browser hover waveform only if feasible with shared components; otherwise listed as deferred. Full `npm test` + build before the last commit (CSS).

## Manager decisions
- Documents paper page / chord symbols / margin bubbles stay out: no such markup exists; no faking.
- Review-loop cap: no UIREVIEW chain beyond one round (queue-hold for v5).

## Platform fit
Reuses: shared tokens, cards, tabs. Registers: none. Specialised: per-studio accents. Tests: typecheck, related unit tests, harness shots. New shared pattern: none.
