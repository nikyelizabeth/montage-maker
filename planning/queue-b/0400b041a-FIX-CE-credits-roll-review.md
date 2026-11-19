# Task

Status: queued
Model: sonnet
Agents: cursor,claude
Id: FIX-CE-credits-roll-review
Release: 1.6.17
Lane: B
Size: small
Depends: UIREVIEW-CE-credits-roll
Owns: src/renderer (CreditsEditor, TimelineView clip title for null-source generators, inspector wiring), src/shared/montage/credits.ts, test/credits.test.ts, planning/app/checks/ce-credits.mjs, planning/app/shots/ce-credits-*, docs/help/video/credits-roll.md, docs/help/video/images/ce-credits-*, planning/reports/FIX-CE-credits-roll-review.md
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, baselines

# Goal
Fix the differences from planning/reports/UIREVIEW-CE-credits-roll.md (verdict FAIL).

## Differences to fix
1. (medium) CreditsEditor is not visible when the Credits clip is selected: inspector shows "Clip: Clip" with generic Video tab. Make the editor appear for credits clips (top of the inspector Video tab) and show it in the shots, including the paste box, timing and columns controls. Must fit 1366x768 (section scrolls, paste field reachable).
2. (medium) Timeline clip label reads "black" for the credits clip; show the clip title ("Credits roll") as the report claims.
3. (medium) Preview shows only a "Credits" caption. Add a mid-scroll shot (roll) and a crawl shot proving rows render and move; put Credits rows in the harness fixture so the text is visible.
4. (low) Add real help images docs/help/video/images/ce-credits-{mirage,light,hc}.png (use `npm run help:shot`) and a Ctrl K / Media menu shot showing "Credits roll".
Also confirm keyboard use: Tab through rows, Enter adds row, Delete removes row.

## Checkpoints
1. Editor visible + clip label fixed; `node --import ./test/ts-hooks.mjs --test test/credits.test.ts` passes; typecheck. Done when ce-credits.mjs asserts editor present and label "Credits roll".
2. Re-shoot Mirage, Light, HC at 1366x768 via hw.ps1 check; help images copied; Read each shot.
3. Queue review `planning/queue/0400b041b-UIREVIEW-FIX-CE-credits-roll-review.md` (Opus, template planning/templates/UIREVIEW-TEMPLATE.md). Per review-loop cap, this is the one fix round.

## Manager decisions
Review-loop cap applies: remaining differences go to queue-hold.
