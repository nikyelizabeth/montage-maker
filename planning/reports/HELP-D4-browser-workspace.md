# HELP-D4-browser-workspace report
Agent: Antigravity
Result: done

## What was done
- Created the user documentation page `docs/help/browser/workspace.md` for the D4 isolated Browser workspace per HD-1, HD-4, HD-5, `docs/help/STYLE.md`, and the layout of `docs/help/music/basics.md`.
- Documented:
  - Browser purpose and strict sandbox isolation from the main application, file system, Node.js APIs, and internal protocols.
  - Homepage setup, search engine choices (Google, Bing, DuckDuckGo, Brave Search, Custom with `%s`), and startup modes (homepage, blank, restore).
  - Bookmarks management and bookmarks bar operation (letter chips, drag-to-reorder, overflow `»`, context menus).
  - Popup blocking mechanism (1.2 s gesture window, status strip options: Allow once, Always allow, Dismiss).
  - Browser lock (access lock, page view destruction, audio/script halt, PIN/password unlock, startup protection).
  - Page and link right-click menus with exact verified labels.
  - Multi-window browsing (caps: 8 windows, 12 tabs/window, 40 tabs all; tab tear-off, inter-window drag-and-drop, merge all, Private Browsing windows).
  - Limits and deferred items explicitly stated as not available (history viewer page, per-site permission prompts, HTTP basic auth modals, opener-dependent popups, DevTools/inspect, page zoom/find, intra-strip tab reorder).
  - Creator troubleshooting guide and safe recovery instructions.
  - Interface level consistency note (Quick/Standard/Pro controls do not differ) and marked "Screenshots: pending".
- Verified no competitor names or forbidden terms ("incognito") appear.

## Source lines relied on
- `docs/CHECKLIST.md`: lines 92 (D4 isolated Browser workspace, popup blocking, Browser lock, deferred items), 101 (F3 right-click menu, bookmarks bar), 104 (G7 several Browser windows).
- `docs/spec/2026-11-02-d4-browser-design.md`: lines 1–11 (isolation partition, WebContentsView, permissions refused, popup gesture rule, lock PIN/password, pop-out).
- `docs/HANDOFF.md`:
  - lines 40 (G7 window limits: MAX_WINDOWS=8, MAX_TABS=12, MAX_TABS_ALL=40, moveTab, mergeAll, tear-off, drop, lock close/restore).
  - lines 49 (F3 menu model `shared/browserMenu.ts`, native menu, bookmarks bar, letter chips, DevTools disabled).
  - lines 517–524 (D4 pure rules, WebContentsView, no preload, node off, own partition, web schemes only, lockBrowser/unlock verifyAuth).
  - lines 919 (D4 test instance results: homepage load, no window.api/require/process, popup blocked/allowed, Always allow, lock destroys pages, wrong PIN backoff).
  - lines 1120 (D4 unresolved/deferred notes: popup-based sign-ins lose opener, hidden browser keeps pages, access lock vs encryption).
- Code contracts:
  - `src/shared/browserMenu.ts`: lines 40–63, 103–130 (menu IDs and exact labels: 'Open media in new tab', 'Download media', 'Download to Library…', 'Extract & Convert…', 'Copy media address', 'Open link in new tab', 'Open link in new window', 'Download linked file', 'Copy link address', 'Set link as home page', 'Bookmark link: show on bookmarks bar', 'Bookmark link: bookmarks list only', 'Set this page as home page', 'Back', 'Forward', 'Reload', 'Move this tab to new window', 'Copy', 'Paste', 'Select all').
  - `src/shared/browserWindows.ts`: lines 7, 25–28, 90–145 (`MAX_WINDOWS = 8`, `MAX_TABS = 12`, `MAX_TABS_ALL = 40`, `moveTab`, `mergeAll`).
  - `src/shared/browser.ts`: lines 10–85, 129–132, 155–203, 227–246, 306–386 (`DEFAULT_HOMEPAGE`, `GESTURE_MS = 1200`, URL checks, search templates, bookmarks bar fit).
  - `src/renderer/src/components/BrowserView.tsx`: lines 37–65, 67–202, 340–401, 435–592, 721–775, 777–868, 882–896, 930–955.
  - `src/renderer/src/components/BookmarksBar.tsx`: lines 11–21, 49–55, 69–93.
  - `src/shared/commands.ts`: lines 68–71, 100.

## Anything that could not be confirmed
- App harness screenshots were not run because lane B does not execute UI harness capture (marked as "Screenshots: pending" per task specification).
- Physical multi-monitor placement of popped-out Browser windows was verified by earlier QA and unit tests, not on live hardware in this pass.

## Tests (actual)
- `npm run typecheck`: clean exit (code 0).
- `node --import ./test/ts-hooks.mjs --test test/help.test.ts`: 6/6 pass, 0 fail.

## Commits (on branch lane-b)
- `d30e109`: `Help: D4 isolated Browser workspace documentation (Antigravity)`
