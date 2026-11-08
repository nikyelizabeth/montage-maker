# UX-home-fidelity-leftovers
Agent: claude
Result: done

## Journey status
Home still opens, lists 8 recent cards with saved covers (blank 0) and the Continue card now shows the open project's real cover.

## Commits
- 5adda98e CP1: `script` font token in `src/shared/designTokens.ts` (tokens.css regenerated), Playhead rules in ui.css use tokens only.
- CP3/CP4 commit: `planning/app/checks/ux-home-fidelity-shot.mjs` opens "Home 1 Summer Trip" (a fixture with a saved cover), returns Home via File > Home and shoots `planning/app/shots/fixtures/home-fidelity-continue.png`.

## Checks (real output)
- `node --import ./test/ts-hooks.mjs --test test/designTokens.test.ts test/uiLibrary.test.ts`: 22 pass, 0 fail.
- `npm run typecheck`: clean. `npm run build`: ok.
- `npm test`: tests 2836, pass 2835, fail 0, skipped 1.
- ux-home-fidelity-shot: all PASS incl. `continue card has a real cover (not a strip)` {img:true, strip:false, 160x133}.
- ux-home-fidelity-sizes: 1366, 2560, 3440, 150% all PASS, blank 0, hover actions shown.
- `npm run fidelity:compose` wrote `planning/reports/fidelity/home.png` (2702x900).

## CP2 (kind badge and "kind - time ago")
Not built: no existing light reader returns a project's kind (`projectCover`/`projectCoverKey` read only the envelope header). A new IPC + preload + type surface was out of scope. Cards keep "Montage project". Logged: backing feature not built yet. Follow-up idea: a small read-only `project:summary` IPC (kinds via `deriveKinds`, mtime) for unprotected files.

## Observations
- At the 150% CSS-zoom emulation scrollWidth is 1550 vs 1440 viewport (horizontal overflow in emulation); earlier commits accepted this emulation as evidence, flagging for the manager.
- Fidelity sign-off (reports/fidelity/SIGNOFF.md) is the manager's.
