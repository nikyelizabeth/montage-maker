# Task

Status: queued
Model: sonnet
Id: UX-home-today-round4-leftovers
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-home-today-round4-2
Owns: src/renderer (Home hub only), planning/app/checks/ux-home-today-round4.mjs, planning/reports/UX-home-today-round4-leftovers.md
Must-not-touch: baselines, planning/reports/fidelity/SIGNOFF.md

## Goal
Low items left after the second Home review (planning/reports/UIREVIEW-UX-home-today-round4-2.md). Parked for visual polish v5 (review-loop cap).

## Checkpoints
1. Continue hero: seed a project with a stored resume position in the harness and shoot "Resume at bar N" at 1440x900. Done when: the shot is read and compared with HomeV7.png.
2. Recent card placeholder: confirm the accent gradient renders when a project has no art (shot shows near-black). Done when: a shot shows a visible gradient in Mirage and Light.
3. Recent card type label: consider top-left like HomeV7 (Flexible tier; record in DESIGN-DECISIONS.md if kept bottom-left).
4. Hint lines: top-right "every command is also in Ctrl K" and the long status-bar hint should show only on first use or move behind "?".
5. Shoot Home at 1366x768 and in all themes (all-themes gate).

## Manager decisions
- Tools help text stays behind the shared InfoTip "i". Library/Jobs open from the right-column cards only.
