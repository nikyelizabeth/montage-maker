## STATE (updated 2026-11-07 by Claude)
Last commit: 5adda98e 1.6.8 UX: script font token + Playhead rules use tokens (CP1); CP3/CP4 commit follows
Done: cp1, cp2 (not built: no light kind reader, logged), cp3, cp4 (typecheck, npm test 2835/2836, build, shots)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-home-fidelity-leftovers
Release: 1.6.8
Lane: A
Size: small
Depends: UX-home-thumbnails-and-evidence
Owns: src/renderer (HubView, Home cards, Home styles), src/shared/designTokens.ts + src/renderer/src/ui/tokens.css (regenerate only), src/renderer/src/ui/ui.css (Playhead px -> tokens)
Must-not-touch: native/, export pipeline, encryption/unlock logic, project data format, protected media paths

## Goal
Close the Home items still MISSING in planning/reports/UX-home-fidelity-rebuild.md and fix the two red unit tests left by earlier 1.6.8 UX commits.

## Checkpoints
1. Red tests (not caused by Home): `test/designTokens.test.ts` "committed tokens.css equals the generated tokens" (tokens.css has `--font-family-script` but `src/shared/designTokens.ts` does not: add `script: "'Courier Prime', 'Courier New', monospace"` and run `npm run ui:tokens`); `test/uiLibrary.test.ts` "raw-value lint: ui.css uses tokens only" (Playhead rules in ui.css lines ~711-720 use raw px: move to tokens or add the allowed token names). Done when both test files pass.
2. Recent cards: kind badge (Music / Combined / Video) and "kind Â· time ago" line. Derive from the project file only through an existing light reader (no new project-format code); if none exists cheaply, keep "Montage project" and log "backing feature not built yet". Done when the shot shows the real badge.
3. Continue card shows a real preview (saved cover of the open project) in the fixture shot: extend the shot script to open a fixture project first. Done when `home-fidelity-continue.png` exists and the card is not a strip.
4. Re-run ux-home-fidelity-shot + ux-home-fidelity-sizes, refresh planning/reports/fidelity/home.png (`npm run fidelity:compose -- <HomeV2.png> <shot> <out>`), typecheck, full npm test, build.

## Manager decisions (already made)
- Rename on a non-open recent and Duplicate are NOT built here (no backing command); the hover row stays Open + more (Reveal, Remove from recents).
- Collapsible sidebar sections, "+ Add section", Documents tab and Templates content wait for their features (Templates is "not built yet" on the card).
- CSS-zoom 150% emulation is accepted as evidence; a true 150% DPI run is covered by `ux-timeline-dpi.mjs`-style CDP emulation if the manager asks.
