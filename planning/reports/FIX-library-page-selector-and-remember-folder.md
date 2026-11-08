# FIX-library-page-selector-and-remember-folder

Agent: Claude
Result: partial (code fixed and tested; the in-app restart check and the selector screenshots were not run)

## Root causes
- Studio tabs (Video / Music / Combined) stuck on Library/Browser/etc. (bug 4): `switchStudio` in `src/renderer/src/App.tsx` (~1582) only set the studio (`setStudioAsk`, layouts) and never changed `view`, so the open page stayed. It now calls `setView('montage')`. All `studio.*` commands and tab clicks go through it (one place). Music is still limited by `availableModes(FLAGS)` (musicStudio flag).
- Library folder forgotten at start (bug 3): `configureLibrary(() => settings?.libraryDir)` (`src/main/index.ts` ~2781) reads the in-memory `settings`, which is loaded lazily by `ensureSettings()`. `library:snapshot` (and the other `library:*` handlers) never called it, so if the window asked for the snapshot before `settings:get` had loaded the settings, the folder resolved to the default folder. The saved value was never dropped on disk: `loadSettings` (`src/main/settings.ts:173`) keeps it and `settings:set` (index.ts:1052) preserves it. Fix: in the central `handle()` wrapper (`index.ts` ~975) every `library:` channel awaits `ensureSettings()` first.
- Unavailable folder: the setting is kept. `LibrarySnapshot.rootMissing` (new, `src/shared/library.ts`, set in `src/main/library/service.ts` snapshot) makes `NoLibrary` show "Library folder not found: <path>" with the existing Choose folder button (locate or pick another).
- Page selector (bugs 1 and 2): the "Page ▾" menu in `Header.tsx` (studio bar) only listed the views of the current studio (`navFor`) and did not include Home or Player. I found no code fault in its item handlers (`viewItems` calls `p.onView`, `Menu` runs `onSelect`), so I could not reproduce "doesn't work in Library" by reading code. I did not run the app, so this stays unconfirmed. The visible defect found was the missing entries. It now lists Home, the views, and Player. The Home top bar tabs gained Split, Convert and Jobs (Home, Library, Player, Browser, Split, Convert, Jobs). Music destinations remain behind `musicStudio` through `navFor`.

## Commits
See the git log entry for this task (single commit).

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/library-nav-remember.test.ts`: 4 tests, 4 pass, 0 fail. These are source-level checks, not a behaviour test of the real load path or a click-through.
- `npm test`: tests 2956, pass 2955, fail 0, skipped 1.
- `npm run build`: ok.

## Not done
- In-app check (choose folder, restart via planning/hw.ps1, same folder; Browser/Library -> Video/Music/Combined) and the mirage screenshots of the selector on Library and Home.
- The "Home" and "Player" menu rows are never shown as checked (the Header only renders on non-Home pages and Player is a separate window).
- The page selector on non-Header bars (Music/Advanced studio bars) was not changed; they keep their own page tabs.
- A behavioural test saving settings with a custom libraryDir and reloading through `loadSettings` was not written (it needs Electron `app` paths).

## Follow-up
Queue file `planning/queue/3495z-FIX-library-nav-inapp-check.md` covers the in-app check and shots.
