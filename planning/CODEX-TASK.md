## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (B1 cp1 tokens)
Done: cp1 (lock banner and Home tile radii now tokens; typecheck + appearance.test.ts 18/18 pass)
Next action: follow-up 3435h1b2 covers cp2 (harness screenshots) and cp3 (privacy harness, full npm test, build).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-app-wide-design-standard-b2
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-app-wide-design-standard-b (A1-A4 done, B1 CSS part done)
Owns: src/renderer (styles.css, shell screens), docs/help, planning/app/checks, docs/spec
Must-not-touch: native/, export/render pipeline, security/encryption logic (visuals only), saved project data

## Goal
Finish B1 of UX-app-wide-design-standard-b. Done in b: modal, menu, toast, recovery bar, project-locked card use the shared radius/elevation/scrim/surface tokens (styles.css). Owed: A2 screenshots, B1 screenshots, remaining shell surfaces.

## Checkpoints
1. Restyle the remaining shell surfaces with tokens only (top bar and workspace switcher, login/profile picker, lock screen incl. decoy and Private Browsing indicators, Home tiles, Settings panels, Command search): replace raw px radius/shadow/rgba with `--radius-*`, `--elevation-*`, `--scrim`, `--space-*`. Done when: `node --import ./test/ts-hooks.mjs --test test/appearance.test.ts` and typecheck pass.
2. Harness screenshots via `planning/hw.ps1` (new check in planning/app/checks): Mirage + one other theme at 1280x800 and 4K for Settings > Appearance, Home, login/lock, a dialog, a menu, a toast, Command search. Done when: PNGs exist in planning/app/shots and are copied with `npm run help:shot` for docs/help/settings.
3. Privacy harness passes (existing privacy check), then full `npm test` and `npm run build` once before the last commit.

## Manager decisions (already made)
- Visual alignment only; no behaviour change.
- Tokens come from src/ui/tokens.css (generated); do not add raw colours.
- Report: planning/reports/UX-app-wide-design-standard-b.md (extend).
