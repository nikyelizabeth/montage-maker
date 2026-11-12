# FIX-menu-row-always-visible
Agent: Claude
Result: done

## Root causes
1. `src/renderer/src/components/Header.tsx` (width effect, ~line 217): the ResizeObserver effect ran once (`[]`). Home renders `HomeTopBar` instead of the `<header>`, so `bar.current` was null at mount and the observer never attached; `width` stayed at the 1280 default after leaving Home, so the layout never reacted to the real window width.
2. `src/shared/headerLayout.ts` `fit1()` / `Header.tsx` `headerLayout({studioSwitch: true})`: row 1 reserved 222 px for a Video|Music|Music Video switcher that now lives in the studio bar (row 2). With 13-15 top-level menus in Video Studio the whole menu bar collapsed into a single hamburger "Menu" button ("the row disappears"). Reproduced at 1280x800 (Video studio, first state) and at 1024x768 (Video, Music Video, Quick, Advanced).
3. The owner rule says extra menus overflow into a trailing "…", never the whole row; the layout only knew full or one-button.

## Fix
- Header.tsx: observer effect re-runs when leaving Home (`[p.view === 'home']`); `studioSwitch: false` for row 1; studio switcher dropdown decision is now `width < 700` (it was `layout.studio`); `barMenus` = shown menus + one trailing "…" menu holding the rest as submenus.
- headerLayout.ts: new `menusShown` (reserves `HEADER_WIDTHS.search` = 112 for the row-1 search button); `menu` stays `full` while at least 2 menus fit, `compact` only below that.
- No change to menu contents (3451ye), Login or Onboarding. Fullscreen / pop-out windows use the same Header; no CSS or main-process (`autoHideMenuBar` only hides the native OS menu, the app draws its own row) condition hid the row.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/headerLayout.test.ts`: 9 tests, pass 9, fail 0 (new: full bar at 1024/1100/1280; overflow "…" at 760 and 15 menus; compact at 400).
- `npm run typecheck`: clean.
- `npm test`: tests 2958, pass 2957, fail 0, skipped 1.
- `npm run build`: ok.
- In-app: `planning/app/checks/ux-menu-row-everywhere.mjs` (new): before the fix FAIL at 1024x768 for studio video, combined, Quick, Advanced (compact button; at 1280 Video studio was compact too); after the fix `ALL PASS` (24 states: Home, Video, Music Arrange/Mix/Edit, Music Video, Quick/Advanced, Browser/Player pages, F11 fullscreen, at 1280x800 and 1024x768). Each menu button is inside the window and `elementFromPoint` at its centre is the button.
- Shots: planning/app/shots/menu-row-{video,music,combined}-{1280x800,1024x768}.png, menu-row-fullscreen-{1280x800,1024x768}.png (mirage, default theme).

## Not done
- 150 % scale and pop-out panel windows were not run separately (same Header component); Library/Convert/Split/Jobs page-menu clicks in the check only matched Browser and Player (the other menu labels did not match).
- Help-page text unchanged (no new feature).

Commit: see CODEX-LOG.md line.
