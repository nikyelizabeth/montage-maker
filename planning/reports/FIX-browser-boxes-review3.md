# FIX-browser-boxes-review3 (3451yi1b1a)

Agent: claude-opus
Result: done
Release: 1.6.9
Commits: bb4e20fe (CP1-3 code + test + decisions), 85b2a8a1 (CP4 browser-* baselines), plus the evidence/report commit (CP4-5) that contains this file.

## Journey status
Browser journey unchanged and working at 1440x900 and 1366x768. You can browse, open Media, select and download, use Bookmarks/History/Settings, lock with the PIN pad and unlock (harness steps `pin, nav, load, media, mediaItems, mediaSelected, bookmarks, history, settings, locks, lock, unlock, security` all ok at both sizes). No regression.

## What changed (touched modules)
- `src/renderer/src/components/BrowserView.tsx`
  - **M2:** box toolbar uses `pressedLook`. The Media button gets `aria-pressed`, and its tooltip ends in "open. Click again to close it" while the box is open. Bookmarks and History get the same tooltip tail. The ⋯ menu gets `pressed={panel === 'settings'}`.
  - **M1:** the Settings homepage group is now "Save" plus one "Use…" menu (Use current page / Use Google / Use blank page). Both are bordered secondary buttons.
  - **L4:** the first card gets a "Homepage" heading, and the field label becomes "Homepage address".
  - **L5:** "Delete all bookmarks" is `kind="danger"`. Its click-again confirm is unchanged.
  - **L7:** "Clear history…" is a compact secondary header button.
  - **L1:** the tab close button gets the class `browser-tab-close`.
- `src/renderer/src/components/PageMedia.tsx`: **L3**, "Select all"/"Clear" are bordered secondary buttons. The media box header uses `browser-side-head` (**L7**).
- `src/renderer/src/ui/Controls.tsx` + `ui/ui.css` (shared library): new opt-in `Toolbar` prop `pressedLook`. Pressed items get `--state-selected` and an accent border, plus a Highlight outline in forced colours. It is opt-in, so the Video timeline (density/snap/blade) and Player (queue) toolbars look the same as before.
- `src/renderer/src/components/Menu.tsx` (shared menu button): new optional `pressed` prop that sets `aria-pressed`. **Deviation:** this file is not in Owns. The task's Platform fit said to add a missing shared state to the library, and the ⋯ button is the shared `Menu`. The change is one optional prop and does nothing when it is unset.
- `src/renderer/src/styles.css` (browser selectors only):
  - pressed ⋯ uses the selected tokens; pressed Media keeps its pink fill and gets accent-2 plus an inset ring
  - **L2:** side-box `img.media-thumb` uses `object-fit: cover`. The general `.media-thumb` keeps `contain`, so test "shown whole" still holds for the dialogs.
  - **L7:** every box header is 32 px
  - **L1:** the tab × is 20 px and muted
- `test/browserBoxes.test.tsx` (new, jsdom):
  - only the open box's button has aria-pressed=true (Media, Bookmarks, History, ⋯/Settings), and clicking again closes the box
  - the homepage group is Save + Use… in one style, and all three presets still call `useCurrent` / `prefs`
  - the first card has a heading, and Delete all bookmarks is danger
- `docs/help/browser/workspace.md`: covers the pressed box button, the "Use…" menu and the red Delete all bookmarks. 5 images were refreshed from the new shots (media, media-selected, history, settings, bookmarks).
- `planning/design/DESIGN-DECISIONS.md`: new entry (M1, M2, L1-L8 decisions).

L6 (Private eye-slash glyph) and L8 (locked card title alignment) are unchanged. The decisions are recorded: a new glyph family, and not forking the shared lock card.

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- Targeted: `node --import ./test/ts-hooks.mjs --test test/browserBoxes.test.tsx test/browserLock.test.tsx test/browserToolbar.test.ts test/browser.test.ts test/browserPrivate.test.ts test/browserMenu.test.ts test/browserWindows.test.ts test/browserTitle.test.ts test/browser-nonblocking.test.ts test/uiLibrary.test.ts` gave `tests 100, pass 100, fail 0`.
- Full `npm test`: `tests 2988, pass 2987, fail 0, skipped 1`.
- `npm run build`: ok (electron-vite, main/preload/renderer built).
- `npm run qa:ui -- --update-baselines` (pr matrix): `Checks: 730 | pass 725 | fail 0 | untested 5 | blocking 0`. This was update mode, so visuals were rewritten, not compared. I committed only the 12 browser-* rows (cause: the smaller muted tab × from L1; the default qa:ui Browser view has no box open). `node planning/app/restore-baselines.mjs` then gave `152 changed, 152 restored to HEAD, 0 mismatches, 0 still differ`.
- Compare run `npm run qa:ui -- --only=1366x768@100` against HEAD baselines:
  - all browser-* rows **pass**
  - **32 non-browser visual rows fail**, for example `library-light 13.27%`, `music-light 8.65%`, `home-mirage 1.23%`, `settings-mirage 0.40%`
  - these are **not caused by this task**: the new CSS is browser-scoped or behind the opt-in `.has-pressed-look`, `Menu.pressed` is unset everywhere else, and `Toolbar` adds a class only when `pressedLook` is set
  - likely causes are stale non-browser baselines or the pre-existing uncommitted harness changes in `planning/app/checks/qa-ui-harness.mjs` / `lib/fresh.mjs` (dirty before this session, not mine)
  - this is a manager item before the 1.6.9 QA gate (see Follow-ups). The run also overwrote the already-dirty `planning/reports/qa-ui-1.6.8.md` and `planning/app/shots/qa-ui/*`. I did not commit them.

## Evidence (images I read)
Board `planning/designs/concept/BrowserV3.png`. App: `fix-browser-bookmarks-mirage.png`, `fix-browser-history-mirage.png`, `fix-browser-media-mirage.png`, `fix-browser-settings-hc.png`, `fix-browser-settings-mirage-1366.png`, and the new baseline `test/ui/baselines/browser-mirage-1366x768@100.png`. Side by side: `planning/reports/fidelity/browser.png` (recomposed with `npm run fidelity:compose`, 2896x900).
Harness measurements at both sizes: 13 px inset, 8 px gap to the scrollbar, 1 filter row, 1-line titles, and all Settings values fit (including "Homepage address").

| Element | Board (BrowserV3) | App (now) | Status |
|---|---|---|---|
| M2 open-box state | the active panel tab is marked | Bookmarks/History buttons get a selected-token background and accent border while open; Media gets an accent-2 fill and inset ring; ⋯ is pressed while Settings is open; aria-pressed on all four | fixed |
| M1 homepage buttons | one bordered card-button style | "Save" and "Use…" are both bordered secondary (also in hc); the presets are in the menu | fixed |
| L1 tab × | small × | 20 px muted ×; active tab keeps its accent border (selected state) | fixed (border kept on purpose) |
| L2 media thumbs | n/a | pictures fill their 40 px square, with no letterbox | fixed |
| L3 Select all / Clear | n/a | bordered secondary, visible in hc | fixed |
| L4 first Settings card heading | groups have headings | "Homepage" heading | fixed |
| L5 Delete all bookmarks | n/a | red danger button; the second click confirms | fixed |
| L6 Private glyph | n/a | eye-slash kept, tooltip names it, pressed while private | unchanged (decision recorded) |
| L7 box header height | n/a | Media/Bookmarks/History/Settings headers are all 32 px; Clear history… is compact | fixed |
| L8 locked card title | n/a | unchanged (shared lock card) | unchanged (decision recorded) |
| Downloads list, Captures, Send to project, Save to Library, panel tabs, trackers/zoom strip | shown | not built | MISSING (manager decisions: no backing feature / separate boxes) |
| Status bar "Video Studio" on the Browser page (U-c) | n/a | unchanged | out of scope (manager decision) |

## Follow-ups
- Queued re-review: `planning/queue/3451yi1b1b-UIREVIEW-FIX-browser-boxes-review3.md`.
- For the manager: 32 non-browser qa:ui visual rows fail at 1366x768@100 against HEAD baselines (listed above), and none are from this task. They need a baseline-cause task before QA-1.6.9.
- Optional later: adopt `pressedLook` in the other studio toolbars (Video timeline blade/snap/density, Player queue), with their baselines refreshed in that task.
- Git index: the 19 pre-existing staged files are still staged and were not committed; this task used explicit pathspecs.
