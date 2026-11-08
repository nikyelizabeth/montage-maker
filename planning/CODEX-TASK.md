## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (FIX-library-page-selector-and-remember-folder)
Done: checkpoints 1-3 in code (studio tabs set view, page selector Home/Player, library calls await settings, folder-not-found notice); npm test 2955 pass 0 fail; build ok
Next action: none; in-app check and screenshots are in queue/3495z-FIX-library-nav-inapp-check.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: FIX-library-page-selector-and-remember-folder
Release: 1.6.9
Lane: A
Size: small
Depends: none
Owns: src/renderer/src/components/LibraryView.tsx, Header.tsx (library/page bars only), App.tsx (page switching wiring), src/main/index.ts (library:* settings persistence only), src/main/settings*, tests
Must-not-touch: library catalog format, protected-area encryption, import pipeline, src/main security (dataPathsOk rule may only be fixed, never loosened for paths outside the profile without the existing consent)

# Goal
Owner 2026-11-08 15:35 PT:
1. "The page selector doesn't work in Library." Find the page/workspace selector shown on the Library page (studio/page tabs or dropdown in its bar) and make every entry switch pages. Root cause with file:line in the report.
2. "The page selector should have Home, Browser, Split/Convert, Jobs etc." Make ONE page selector that is the same on every page (Home, Library, Player, Browser, Split, Convert, Jobs, Video/Music/Combined studios): it lists every top-level page the app has (Grep the page/view union in App.tsx â€” e.g. home, library, player, browser, split, convert, jobs, studios), highlights the current one, works by mouse and keyboard, and respects feature flags (Music only behind musicStudio). Use the shared Menu/segmented component; keep the File/Edit menu row.
3. "Every time the program closes the Library detaches from its folder, so you have to reopen it every time." The library folder must be remembered across restarts per profile. Reproduce: choose a library folder (library:chooseDir saves settings.libraryDir, index.ts ~1771-1786), quit, start again â†’ it should open the same folder. Check: is libraryDir saved but dropped on load (e.g. settings merge at index.ts ~1052 `libraryDir: settings?.libraryDir` when settings is null at startup, or the dataPathsOk check at ~1449 rejecting a folder outside the profile folder and silently resetting)? Fix the root cause; if a folder is unavailable at start (unplugged drive), keep the setting and show "Library folder not found: <path> â€” Locateâ€¦ / Choose another" instead of forgetting it. Root cause with file:line in the report.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole.

## Checkpoints
1. Bug 1 + 2 with tests (each entry navigates; same selector on every page).
2. Bug 3 with a test that saves settings with a custom libraryDir, reloads them through the real load path and gets the same folder; in-app check: choose folder â†’ restart app (planning/hw.ps1) â†’ library shows the same folder.
3. `npm test`, `npm run build`, shots of the selector open on Library and Home (mirage), commit, report planning/reports/FIX-library-page-selector-and-remember-folder.md.

## 4. Studio tabs do nothing while Library is open (owner 15:39 PT)
"When you select Video, Music or Combined while the Library is open, it stays in the Library." Choosing a studio tab (Video / Music / Combined) from the Library page â€” and from Player, Browser, Split, Convert, Jobs and Home â€” must leave that page and open the chosen studio (with the current project; Music only behind musicStudio). Likely the studio tabs only change the studio of the editor without switching the page/view away from 'library'. Fix in one place (the shared navigation), root cause with file:line in the report, and add a test per page: page X â†’ click Video/Music/Combined â†’ the studio is shown and the page is no longer X. Include it in the in-app check.

Owner 15:40 PT: "same for Browser" â€” confirmed: on the Browser page the Video/Music/Combined tabs also stay on Browser. The Browser page has its own bar (BrowserView / its studio bar variant) â€” make sure it uses the same shared navigation; test Browser explicitly in the in-app check (open Browser â†’ click Video â†’ Video studio shown).
