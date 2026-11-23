# EXPRb report
Agent: Claude
Result: done

## What
- Persistence: additive `exprBindings` list on the music section (like `visualModulation`), written only by the new `setExprBindings` command (validated, one undo step, empty list removes the key). Sealed with the project; no migration. Files: `src/shared/expressions/bindingsModel.ts`, `music/model.ts`, `musicModelComplexityHelpers.ts`.
- Shared evaluation (preview == export): `withExpressions` (`src/shared/expressions/wiring.ts`) wraps the prepared picture modulation inside `pictureModulation` (`music/visualModTrack.ts`), the single entry of Preview and export. Base (modulated or neutral) -> `evalBinding` -> clamp to setting range. Broken/disabled expression plays the base value.
- `audio(n)` = n-th non-follower modulator envelope 0..1, pure function of project data + frame; nothing touches the audio thread.
- UI: `components/expressions/ExpressionsSection.tsx` mounted in the Modulation dialog (Music Video + Labs picture modulation); commit on Enter/blur, inline error, "?" help popover, On switch, Remove. Row style `.expr-row` in `music/modulation.css`.
- Commands (held; `^expr\.` added to HELD_ID, exposed-commands.json untouched): `expr.edit`, `expr.enable`, `expr.disable` (enable/disable = all expressions, one undo step). Tier + access points in commandOrganisation.ts; snapshot + inventory fixture updated.
- Decision: expressions are keyed `<layerId>.<setting>` on the existing picture-setting set (opacity, scale, position, rotation, brightness, contrast, saturation, blur), because that is the only animatable-property sampling path shared by preview and export today.

## Commits
8c1865d42 (cp1,2,4) and the cp3/cp5 commit that follows it.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/expressions.test.ts test/expressionsWiring.test.ts test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`: pass 125, fail 0.
- Neighbours: modulationVideoLanes (6 pass, includes real FFmpeg), ui/*, modulationVideoParity, studioNav, commandOrganisation*: 33 pass, 0 fail.
- Harness `planning/app/checks/expr-field.mjs` (hw.ps1): 7 PASS, ALL PASS. Shots: planning/app/shots/expr-valid-1366x768.png, expr-error-1366x768.png (read; row layout adjusted after first shot).

## Not done / follow-ups
- Manager: delete/review: I wrote planning/queue/EXPRb1-UIREVIEW-EXPRb.md (UI review of the Expressions section); it was moved to planning/_to_delete/ by someone before I could commit it. I did not recreate it. A UI review of the Expressions section (all themes, 100/150%) is still wanted; the file in _to_delete has the full text.
- Decoy/locked profile: the list is part of the music section, so a decoy project simply has none; the test asserts persistence and removal, not a decoy fixture specifically.
- Other themes/scales not shot: left to UIREVIEW-EXPRb (queued).
- Full `npm test` (CSS touched): 7293 tests, 7280 pass, 1 fail (`commands.test.ts` "command map document lists every command id": new ids missing from docs/spec/2026-11-03-ui-command-map.md). Fixed by adding the row; `commands.test.ts` re-run: 29 pass, 0 fail. The rest of the suite was green in that run. `npm run docs:map` regenerated docs/MAP.md (was stale).
