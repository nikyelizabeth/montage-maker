## STATE (updated 2026-11-10 by claude-opus)
Last commit: d6a83868 FIX-UX-music-commands-studio-scope-review: test Media > Import MIDI after Add audio (hidden in Video); harness asserts palette closed + no tooltip on menu shots, ALL PASS; shots, report (claude-opus)
Done: CP1 (Media has Import MIDI after Add audio; test that it is hidden in Video), CP2 (harness: palette closed + no tooltip asserted, ALL PASS, shots read), CP3 (ui:inventory, docs:map, full npm test 3418/3419 pass + 1 skipped, build OK)
Next action: none. Promoted a THIRD time (2026-11-10, after 7679bb9f) although d6a83868 completed it and c5572f29 closed it; menuModel.ts:148 still has music.importMidi after music.addAudio, uiReachability + commands re-run 29/29 pass, Status set to done again. Manager: please remove this file from the held/queue set so the runner stops re-promoting it. The re-review queue/3500a9-UIREVIEW-UX-music-commands-studio-scope-2-waiting.md can run now.
Failing: none
Files in progress (uncommitted): none from this task (dirty planning/ paths that were already modified on entry are left as they were)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-music-commands-studio-scope-review
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-UX-music-commands-studio-scope
Owns: src/shared/menuModel.ts, src/shared/commands.ts, test/uiReachability.test.ts, test/commands.test.ts, planning/app/checks/ux-music-commands-studio-scope.mjs, planning/app/shots/ux-music-commands-studio-scope, planning/reports/FIX-UX-music-commands-studio-scope-review.md
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, any baseline
Output: d6a83868

# Goal
Fix the medium difference from planning/reports/UIREVIEW-UX-music-commands-studio-scope.md: Music Studio's Media menu must show Import MIDI… next to Add audio…, as the F8 task intended. Today `music.importMidi` is only in File › Import.

## Checkpoints
1. Add `c('music.importMidi')` to the Media menu in `src/shared/menuModel.ts` after `music.addAudio`. The existing `studio:music+combined` need hides it in Video. Keep it in File › Import too (several access points to one registry command are fine). Done when: `npm run typecheck` and `node --import ./test/ts-hooks.mjs --test test/uiReachability.test.ts test/commands.test.ts` pass, with a test that Media contains music.importMidi and that it is hidden in Video.
2. Re-shoot the menu shots (music-media-menu, music-view-menu, combined-command-search) with the Ctrl K palette closed before opening a menu and with the pointer placed so the tooltip does not cover rows. Update the harness check so it asserts Import MIDI… inside the Media menu. Done when: the check prints ALL PASS and you have Read the new PNGs.
3. Run `npm run ui:inventory` and `npm run docs:map`, and commit.

## Manager decisions
- Import MIDI stays in File › Import as well.
- A new review `3490e1b-UIREVIEW-UX-music-commands-studio-scope` must follow this fix (the review-loop cap allows this one fix round only).


## Runner 2026-11-10T16:08:47: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 2026-11-10 16:18: lane B batch merged at 15:53 (develop has 3490e) — dependency met.
