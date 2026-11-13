# FIX-DAW-E5a-review: plugin editor UI fixes (M1-M3, L1-L5)

Agent: claude-opus
Result: done

Journey: Music Studio, hosted plugin editor: open, toggle dock/show from the slot row, dock list, Mix view, close, quit/restore, lock. All of it works at 1366x768, 1440x900 and 1366x768 @150 %. No crash, no data loss, and no journey stage regressed (`daw-e5a-plugin-editor` still 28/28).

## What changed and why
| Id | Fix | Where |
|---|---|---|
| M1 | A new editor with no saved place opens on the **app window's display**, at the window's content top-left + 80,80, clamped into that display's workArea. Each further new editor cascades +32,+32 and wraps back before it would leave the workArea. Saved and open places still win. With no anchor (window minimized), it uses the first display + 80,80 as before. | `src/main/pluginEditors.ts` `firstEditorPlacement`, broker `lastPlaced` (reset on `closeAll`), injected `anchor()`; `src/main/index.ts` `anchor: win.getContentBounds()` (null while minimized). No IPC, format or lock-order change. |
| M2 | The slot-row **Editor** button is a real toggle. While the editor is shown it is pressed (`aria-pressed=true`), titled "Dock the plugin editor window (the plugin keeps running)", and a click docks it. While docked or closed, a click shows it ("Show the plugin editor window"). The aria-label follows the action. It is still disabled with its reason when the plugin is not running. | `store/plugins.ts` `editorToggle`; `PluginSlotsDialog.tsx` (Editor button only) |
| M3 | Mix view: while the list exists, the mixer-only body stacks into a column. The list sits under the strips at full width as one compact section, never as a side column. | `pluginEditors.css` (`.music-body:has(> .mu-editors)`). No TSX change was needed in MusicWorkspace. |
| L1 | The list section no longer shrinks (`flex: 0 0 auto`) and keeps its own top border and spacing. **Not fully fixed:** in the Arrange dock at 1366x768, the mixer's own scroller still clips its last row ("Tools: recorder…", 7 px) at the list's border. That row scrolls into view. Ending the scroller on a row boundary means changing the shared mixer scroller in styles.css, which is outside this task's Owns. Left for the polish queue. | `pluginEditors.css` |
| L2 | List button tooltips: Dock "Hide the window and keep it in this list; the plugin keeps running", Show "Show the plugin editor window", Close "Close the window; the plugin keeps running". The word "Dock" is kept (spec section 15). | `EDITOR_LIST_TIPS`, `PluginEditorsList.tsx` |
| L3 | `not-running` now reads "The plugin is not running, so its editor cannot open. Play the song, then try again." | `EDITOR_REFUSAL` |
| L4 | When Ctrl K Show, Dock or Close plugin editor has nothing to act on, it now shows a notice through the shared notification toast instead of silently doing nothing. Show says "Open a track's Plugins dialog and pick a plugin first." | `runEditorCommand`, `EDITOR_NO_TARGET` |
| L5 | One spacing token (`--space-4`, the row gap) between plugin name and track in both layouts. The name no longer stretches, so the wide gap in the dock is gone. Measured gap: 8 px in the dock and in Mix view at every size. | `pluginEditors.css` |

## Commits
- 5e9586b cp1 M1 first placement + test
- e231b3f6 cp2-cp4 renderer: toggle, Mix list under the mixer, lows L1-L5 + store tests
- (final commit) cp5: harness extension, gap token 8 px, help text and images, report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/pluginEditorStore.test.ts test/pluginEditors.test.ts`: `tests 27, pass 27, fail 0`. New tests: M1 placement (second display, cascade, wrap, corner clamp, no anchor, saved place wins), M2 toggle states, L2/L3/L4 texts and the no-target notice.
- `npm run typecheck`: ok (no output)
- full `npm test`: `tests 4034, pass 4031, fail 0, cancelled 0, skipped 3`
- `npm run build`: ok
- `npm run docs:map`: regenerated (1776 files)

## In-app checks (hw.ps1 check, isolated data, stub VST3)
- `planning/app/checks/uireview-daw-e5a.mjs` (extended, all old rows kept): **`uireview-daw-e5a: 63/66 as expected`** (was 42/45). The 3 NOTEs are the same as in the review: the slot was already running before play, so there was nothing to refuse. New PASS rows at all three sizes:
  - FIX M1 first editor near the app window: 1366: window 3746,624 → editor 3834,704. 1440: 3672,492 → 3760,572. @150: 2037,156 → 2125,236.
  - FIX M1 cascade: the next new editor opens at +32,+32 (3834,704 → 3866,736), inside the work area.
  - FIX M2: a click while shown docks it (pressed false, Show title); a second click shows it again at the same bounds (pressed true).
  - FIX M3: Mix list top = mixer bottom (617/749/623), list width = mixer width (1366/1440/1371), list height 97-98 px.
  - FIX L2/L5: tooltips match, name-track gap 8 px.
- `planning/app/checks/daw-e5a-plugin-editor.mjs`: **`28/28 passed`**. It includes the graceful-quit save, restore at the saved place (300,220), and lock with no plugin host window left.

## Before / after (images read)
"Before" = the review's measured facts and its committed shots (41b6395a). "After" = shots re-taken in this task with the same names under planning/app/shots/.
| Element | Before | After | Shots read |
|---|---|---|---|
| First editor place | first display +80,80, can be on another monitor | app window's display, window +80,80, cascade +32 | harness rows (native window, no screenshot) |
| Editor button | drawn pressed, click did nothing | pressed while shown, click docks; released after, click shows | dialog-open-light-1366, fix-toggle-off-hc-1366, daw-e5a-slot-editor-open-1366 (mirage) |
| Mix view list | full-height, mostly empty side column | one row under full-width strips | mix-view-mirage-1366, mix-view-hc-1366@150 |
| List tooltips | none (`title:""`) | Dock/Show/Close explained | harness rows |
| Name/track spacing | almost none in Mix, wide in dock | 8 px in both | mix-view-mirage-1366, dock-detached-pink-1440 |
| Arrange dock at 1366 | Tools row half cut at the scroller edge | unchanged (L1 note above) | dialog-open-light-1366 |

## Help
docs/help/music/plugins.md "Plug-in editor windows": first placement and cascade, the Editor toggle, the Mix-page row, hover tips, the plain not-running text, and the Ctrl K no-target notice. Images were refreshed with `npm run help:shot`: plugins-editor-button.png (pressed Editor), plugins-editor-list.png, and new plugins-editor-list-mix.png.

## Deviations / decisions
- M3 was done with CSS only (`:has`) instead of moving the TSX in MusicWorkspace. This is less code and leaves the docked layout untouched. Codex decision: it is the safest option because the shared mixer rules in styles.css stay as they are.
- L4 notices go through the shared notification toast (`pushToastNotification`). Dock and Close also get their own no-target texts, so no command does nothing silently.
- The harness's step 2 now clicks the Editor button only when the editor is not already shown. The button is a toggle, and a second click would have docked it.

## Follow-ups
- L1 remainder (the mixer scroller clips its last row at 1366x768) goes to visual polish. It needs a styles.css change to the shared mixer scroller. No new queue file: the re-review 3550a1b is already queued, and the review-loop cap sends further polish to queue-hold.

## Manager: delete
- planning/app/shots/uireview-daw-e5a-failure-{1366x768,1440x900,1366x768-150}.png: these are leftovers from my first harness run. That run's step 2 clicked the new toggle shut, so it failed (fixed in the harness). They were committed by mistake in fda15687 because `git restore --staged` was refused in this session. They are not evidence and can be removed.

## Not touched
native/**, protocol 16 / relay, IPC channel names and rules, plugineditors.json format, lock/shutdown order, command ids, shared Dialog and tooltip.

Dirty paths on entry, not mine and not committed: package.json, package-lock.json, planning/CURRENT-RULES.md, planning/roadmap/RELEASE-MAP.md, planning/app/shots/daw-e3b-*.png (8), deleted planning/queue files (runner), Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.
