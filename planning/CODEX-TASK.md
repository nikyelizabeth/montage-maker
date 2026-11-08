## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (CP1 fixture covers)
Done: CP1 (fixture:demo --kind home writes real covers; ux-home-fidelity-shot reports blank: 0)
Next action: CP2 hover row (Open + more menu: Rename/Reveal/Remove from recents) in HubView.tsx with a reachability test, then CP3 evidence shots.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-home-thumbnails-and-evidence
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-home-fidelity-rebuild
Owns: src/renderer (HubView, Home cards), src/main/covers.ts (cover generation only), fixture generation (scripts/fixture demo)
Must-not-touch: native/, export pipeline behaviour, encryption/unlock logic, project data format, protected media paths

## Goal
Finish Home fidelity (FIDELITY-GATE Home checklist): recent project cards must show real thumbnails (a blank card is a FAIL) and the evidence set must exist.

## Checkpoints
1. Fixture projects (`npm run fixture:demo -- --kind all`) get real saved covers generated from fixture media (frame grab via the existing covers pipeline). Done when `ux-home-fidelity-shot.mjs` reports `blank: 0`.
2. Recent cards: hover row with Open + "more" menu (Rename/Reveal/Remove from recents via existing commands; Duplicate only if a command exists, else omit and note "backing feature not built yet"). Done when a reachability test covers the hover actions.
3. Evidence: run `planning/app/checks/ux-home-fidelity-shot.mjs` (Mirage 1440x900, Light, High contrast already scripted), add 1366x768, 2560x1440, 3440x1440 and 150% shots, compose side-by-side with designs/concept/HomeV2.png into planning/reports/fidelity/home.png, per-item checklist PASS/MISSING in planning/reports/UX-home-fidelity-rebuild.md. Then typecheck, full npm test, build.

## Manager decisions (already made)
- Placeholder gradient thumbs stay only as fallback for projects with no media.
- Protected-profile projects never get covers generated outside the encrypted path; skip them (keep gradient).
- Duplicate is not added as new behaviour in this task.
