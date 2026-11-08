# Report

Task: F3-browser-context-menu · Result: partial (all code, tests and docs done; the native right-click menu itself and real downloads could not be driven by the check scripts)

## Changes
- `src/shared/browserMenu.ts` (new): menu model per target (none, link, image, video, audio, blob/protected), `buildMenu`, `mediaProblem`, `BrowserMenuEvent`. Empty while locked.
- `src/shared/browser.ts`: `Bookmark.showOnBar`, `prefs.showBar`, `setOnBar`, `moveOnBar`, `barBookmarks`, `barFit` (overflow), `barVisible`; `addBookmark` takes `showOnBar` (an existing address only changes its bar setting); old files load with every bookmark off the bar.
- `src/shared/pageMedia.ts`: `kindOfAddress`, `itemFromAddress` (list entry for a clicked address).
- `src/main/browser.ts`: `context-menu` handler on each Browser tab only (`showMenu`, `chooseMenu`), native `Menu`, actions (open in new tab, copy address, download, library / convert via the panel dialog, set home page, bookmark to bar or list, back/forward/reload/copy/paste/select all); `bookmarkMove`; `bookmarkEdit`/`bookmarkAdd` take `showOnBar`.
- `src/main/windows.ts`, `src/preload/index.ts`: new `browser:menu` channel (editor only) and `onMenu`.
- `src/renderer/src/components/BookmarksBar.tsx` (new): bar with letter icons, overflow `»`, drag to reorder, right-click Open / Open in new tab / Edit… / Move to bookmarks list only / Delete.
- `src/renderer/src/components/BrowserMediaDialog.tsx` (new): first-use notice, destination, convert format and range for one item (Download to Library, Extract & Convert).
- `src/renderer/src/components/BrowserView.tsx`, `styles.css`: bar under the address bar, "Show bookmarks bar" toggle (Settings and Bookmarks list), list right-click "Show on bookmarks bar" / "Move to bookmarks list only", ▤ marker for bar bookmarks.
- `test/browserMenu.test.ts` (new, 17 tests): menu per target type, URL validation, set-home http/https only, no handler in app windows, flag migration, bar order, reorder, overflow.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/SECURITY.md`: F3 entries and context-menu scope.
- `planning/app/checks/f3-*.js`: in-app check scripts.

## Commits
- 7403856 Browser: right-click menu for links and media

## Checks
- `npm run typecheck`: clean.
- `npm test`: 1229 tests, 1228 pass, 0 fail, 1 skipped.
- `npm run build`: ok.

## Deviations / open questions
- **No "Inspect" item in dev builds.** Page DevTools are disabled in every build (and are closed if opened), so an Inspect item would contradict the Browser hardening. Say if you want it behind a dev-only switch.
- **Bar icons are coloured letters, not favicons.** Nothing is fetched for the bar, so the lock and privacy rules stay as they were.
- "Download linked file" is enabled only for addresses that name a video, audio or image file (the extraction jobs handle only those); other links show it disabled with the reason.
- "Download media" with the first-use notice not yet accepted opens the panel dialog (notice first). With it accepted it starts at once and a message says so; files go to the Downloads folder as in the sidebar.
- "Edit…" on a bar bookmark opens the Bookmarks list with that bookmark in edit mode.
- "Bookmark this page / link" shows two flat items (bar, list only), not a submenu.
- Existing star button still adds a list-only bookmark.

## In-app checks
- Bookmarks bar shows the three bar bookmarks and hides the list-only one: pass. `planning/app/shots/f3-bm-bar.png`
- Right-click a bar bookmark shows Open / Open in new tab / Edit… / Move to bookmarks list only / Delete: pass. `planning/app/shots/f3-bm-menu.png`
- "Move to bookmarks list only": bar loses it, list keeps it (▤ marks bar ones): pass. `planning/app/shots/f3-bm-move.png`
- Not run: the page's native right-click menu (links, media), downloads and Download to Library. The native OS menu is not in the page DOM and the check scripts cannot click it. The bookmarks added by the checks used the panel's API (`bookmarkAdd` with `showOnBar`), not the right-click menu. No `f3-*.png` shots for the link/image checks, and "set home page from a link" was not run either. The first-run setup dialogs of the fresh instance cover part of the screenshots.

## Manual checks needed
- Right-click a link on a page: Open link in new tab opens a tab; Copy link address; Set link as home page (Home button then goes there); Bookmark link on the bar / list only.
- Right-click an image: Download media creates a Jobs entry and the file appears; Download to Library adds it to the Library (also an encrypted folder); Extract & Convert… opens the dialog.
- Right-click a video served as a blob (most streaming sites): the download items show disabled with the explanation.
- No menu while the Browser is locked.
- Drag a bar bookmark to reorder it; narrow the window to see the `»` overflow.
