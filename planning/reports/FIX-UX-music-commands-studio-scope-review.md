# FIX-UX-music-commands-studio-scope-review

Agent: claude-opus
Result: done

## Journey status
Music Studio import journey: unchanged and passing. Import MIDI… is now reachable from Music › Media (right after Add audio…), from File › Import, and from Ctrl K. Video still hides it.

## What / why
UIREVIEW-UX-music-commands-studio-scope found one medium difference: Import MIDI… was missing from Music Studio's Media menu. It also found two low evidence problems: the Ctrl K palette was still open behind the menu shots, and the focus tooltip covered menu rows.

- CP1: `music.importMidi` is in the Media menu after `music.addAudio` (`src/shared/menuModel.ts:147-148`). That line was already on develop when this task started: it came in with a lane B merge (commit 07658958), so this task did not change `menuModel.ts`. I added the test that was missing, in `test/commands.test.ts`. It checks that Media has Import MIDI right after Add audio, that File keeps it, and that Import MIDI and Add audio are hidden in Video and shown in Music and Music Video (the `studio:music+combined` need).
- CP2: harness `planning/app/checks/ux-music-commands-studio-scope.mjs`:
  - `closeSearch` now sends Escape to the palette's own input and checks that the palette is gone (`music-palette-closed-before-menus`).
  - New `openMenuForShot`: opens the menu and waits. Opening the menu gives keyboard focus to the first row, and that focus shows a tooltip. The harness hides it with the scroll event, which hides tooltips but leaves the menu open. Before each shot it checks that the tooltip and the palette are both gone (`*-menu-shot-clean`). After each shot `closeMenu` closes the menu.
  - New check `music-media-import-midi-after-add-audio`: Import MIDI… must be the row right after Add audio…. The theme loop (7 themes) uses the same clean opening, and each theme shot has its own clean-shot check.
  - The harness now uses this worktree's build first, and lane B's build only when this one is not built.
- CP3: `npm run ui:inventory` gave no content change (line endings only). `npm run docs:map` regenerated `docs/MAP.md`.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/uiReachability.test.ts test/commands.test.ts`: tests 29, pass 29, fail 0.
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `npm run build`: built OK.
- `npm test`: tests 3419, pass 3418, fail 0, cancelled 0, skipped 1.
- `planning/hw.ps1 check planning/app/checks/ux-music-commands-studio-scope.mjs`: `ALL PASS`. Media items: `["Add audio…","Import MIDI…","Library","Media Player","Play a file…"]`. Every `*-menu-shot-clean` check returned `{"tip":false,"palette":false}`.

## Screenshots (I read every one of these)
planning/app/shots/ux-music-commands-studio-scope/
- music-media-menu.png: Add audio…, Import MIDI…, Library, Media Player, Play a file…. No palette, no tooltip.
- music-view-menu.png: Video Studio, • Music Studio, Music Video Studio, Library, Workspace presets. No Montage, no palette, no tooltip.
- combined-command-search.png: the Ctrl K palette with "Mix as audio" returns Mix as audio file…, Music mixer in its own window and Pan law….
- music-media-{mirage,studio,hardware,light,gray,pink,hc}-1366.png: 7 theme shots. I read hc and light: both are readable and every row is visible.

## Difference table (UIREVIEW findings)
| element | expected | app now | status |
|---|---|---|---|
| Music Media: Import MIDI… | right after Add audio… | right after Add audio… | fixed |
| Menu shots: palette behind the menu | closed | closed (asserted) | fixed |
| Menu shots: tooltip over rows | none | none (asserted) | fixed |
| Music View: no Montage row | hidden | hidden, every row visible | fixed (evidence) |

## Follow-ups
- The re-review is already queued: `planning/queue/3500a9-UIREVIEW-UX-music-commands-studio-scope-2-waiting.md`. Its dependency, this task, is now done. This was the one allowed fix round under the review-loop cap.

## Deviations
- CP1's menu line was already on develop from a lane B merge, so this task only added the tests for it.
- Tracked files that were already modified when I started are not committed by this task. Examples: planning/app/checks/qa-ui-harness.mjs, ux-estimate-ai-shots.mjs, many planning/app/shots/*.png, and the queue deletions made by the runner.
