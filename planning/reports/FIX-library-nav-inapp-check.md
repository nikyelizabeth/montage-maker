# FIX-library-nav-inapp-check

Agent: claude
Result: done (in-app checks run through planning/hw.ps1; no src changes were needed)

## What was checked
Check script: `planning/app/checks/fix-library-nav-inapp.mjs` (new), run with
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-library-nav-inapp.mjs`
after `npm run build`. Isolated data under %TEMP%, default 1280-wide window, skin `mirage` (`data-daw="mirage"`), colour scheme dark.

1. Studio switch from every page (checkpoint 1). Pages reached through the Page selector (`menuitemradio` items in the studio bar): Library, Browser, Split / Trim, Convert, Jobs. From Home a project was created with New, because Home has no studio switch of its own. Each studio (Video, Music, Music Video) was picked and then read back: the editor (Page: Montage, or the music tabs) and the active studio must match.
   Output (verbatim, final run):
   ```
   PASS home shown at start
   PASS from Home (new project) -> video
   PASS from Home (new project) -> music   {"current":"music","musicTabs":3}
   PASS from Home (new project) -> combined
   PASS page Library reached
   PASS from Library -> video / music / combined
   PASS page Browser reached  {"title":"Page: Browser ▾"}
   PASS from Browser -> video / music / combined
   PASS page Split reached    {"title":"Page: Split / Trim ▾"}
   PASS from Split -> video / music / combined
   PASS page Convert reached
   PASS from Convert -> video / music / combined
   PASS page Jobs reached
   PASS from Jobs -> video / music / combined
   ```
   Music is offered in the studio switch, so the musicStudio flag is on in this build.
   Player is not checked: the Player item opens a separate window (`player.open`), so there is no studio switch on the main window to test there.

2. Library folder kept across restarts (checkpoint 2).
   Output (final run):
   ```
   PASS library root = chosen folder (start 1)
   PASS library root = chosen folder after restart (start 2)
   PASS Home reached after restart
   ```
   Deviation: the native folder dialog cannot be clicked by a script. The chosen folder was written into the isolated `settings.json` (`libraryDir`) while the app was stopped. The app was then started, `library.create()` ran in that folder, the app was stopped and started again, and `library.snapshot().root` still equalled the chosen folder with `rootMissing` false. This tests the load path (`ensureSettings` → `loadSettings`) that caused the original bug; it does not test the Choose-folder click itself.

3. Screenshots (checkpoint 3). Committed with `git add -f`:
   - `planning/app/shots/fix-library-nav-page-selector-library-mirage.png`: the Page selector open on Library, listing Home, Montage, Library, Convert, Split / Trim, Jobs, Browser, Player. The Library body shows "Library folder not found" because that isolated run has no library yet.
   - `planning/app/shots/fix-library-nav-home-mirage.png`: Home after restart. Home has no Page selector; its page tabs (Home, Library, Player, Browser, Split, Convert, Jobs) are the selector there.

## Root cause of the earlier "studio switch does nothing" symptom (from the diagnostic run)
Not a product bug. The Page menu items are `menuitemradio` and the menu bar also has items named Browser; a `[role^="menuitem"]` text match picked the menu-bar item. The check now matches `menuitemradio` only. No src change was made.

## Tests
- No src or test file changed, so no unit test or typecheck was needed for this task. `npm run build` ran once and passed (electron-vite build, `✓ built in 844ms` for the renderer).
- The source-level tests from the parent task were not re-run.

## Not done / follow-ups
- Player page: separate window, not covered by the studio-switch check (see above).
- Home studio switch: Home has no studio control; the check used New from Home.
- Native folder dialog (`library:chooseDir`) not clicked; restart persistence was tested through `settings.json`.
- Leftover diagnostic file `planning/app/checks/fix-page-menu-diag.mjs` could not be deleted (the `rm` command was refused). It is untracked and should be removed by hand; it is not part of this commit.
