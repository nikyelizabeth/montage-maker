# UX-studio-organization-pass-e
Agent: Claude
Result: done

## Journey
No journey stage regressed: only ordering/menus changed in passes b-d; this task added a check script and help text.

## cp1 Efficiency (clicks to start a common job, mouse clicks from the main window)
Method: counted from the code and the pass-b/c/d commits (menu model, toolbar registry, JobsPanel), not replayed against a v1.6.7 build. "Before" = v1.6.7 behaviour from those commits' diffs (menu entries in File/Media/Tools, toolbar order); "after" = now (develop). Ids, shortcuts and commands are unchanged in every row, so Ctrl K and keys cost the same.

| Surface | Job | Before | After |
|---|---|---|---|
| Convert | Open Convert | 1 (Convert tab) | 1 |
| Convert | Tick an option (checkbox label) | 1, label 17-19 px tall | 1, label 20 px (measured, cp4) |
| Convert | Choose a preset | 1-2 | 1-2 (already sectioned, unchanged) |
| Convert | Add files and start | 2 | 2 |
| Convert | See the queue | 1 (Jobs tab) | 1 |
| Jobs | Open Jobs | 1 | 1 |
| Jobs | Details… | 1 | 1 (now in the first group, next to the title) |
| Jobs | Change Performance | 1 (select) | 1 (select, own group) |
| Jobs | Set "When all jobs finish" | 1 | 1 (background group) |
| Jobs | Pop out Jobs | 1 | 1 |
| Player | Open the media player | 2 (Media > Play a file…, or Tools) | 2 (Player > Open Media Player), 2 via Media still works |
| Player | Play a file | 2 | 2 (Player > Play a file…) |
| Player | Play / next / stop | 1 (transport) | 1 (transport grouped: previous, play, stop, next) |
| Player | Frame step | 1 | 1 (own frame group) |
| Player | Open in Split / Trim | 2 (player menu) | 2 (Player > Send to), only while the player is open |
| Browser | Open the Browser | 1 | 1 |
| Browser | New window | 2 (File > New Browser window) | 2 (Browser > New window; File entry kept) |
| Browser | Private window | 2 (File menu) | 2 (Browser > Private window) |
| Browser | History | 1 (toolbar) | 1 (toolbar, panels group) or 2 (Browser > History) |
| Browser | Bookmark the page | 1 | 1 (page group) |

Result: no job costs more clicks; the gain is findability (Browser and Player now have their own top menus, toolbar groups are contiguous), not fewer clicks.

## cp2 Harness screenshots
`planning/app/checks/ux-org-e-shots.mjs`, run with `planning/hw.ps1 check` after `npm run build`. It ran clean (no notes, no error). Shots in planning/app/shots/uxe-<surface>-<theme>-<size>-s<scale>.png for settings-hit ("theme"), settings-nohit ("zzzqqq"), convert, jobs, player (launcher), browser; themes mirage + light; 1366x768, 1920x1080, 2560x1440 at scale 1 and 1366x768 at scale 1.5 (46 shots; first run had no player shots because the item is in the Player menu, fixed and re-run).
Jobs header at 1366x768 (measured): toolbar scrollWidth 1334 = clientWidth 1334, 3 groups, 0 outside the toolbar, page scrollWidth 1366 = innerWidth (no overflow). Same at 1920, 2560 and 1366@1.5 (1336/1336). Viewed: settings-hit, settings-nohit, jobs, player and browser at 1366x768 mirage.

## cp3 Help
- docs/help/settings/appearance.md: new "Search settings" section with images/settings-search-mirage.png.
- docs/help/video/jobs-and-player.md (new): Jobs header groups (images/jobs-header-mirage.png) and Open Media Player (images/player-launcher-mirage.png).
- `node --import ./test/ts-hooks.mjs --test test/help.test.ts`: 6 pass, 0 fail.
- Deviation: a first copy docs/help/browser/images/browser-view-mirage.png was made, then judged unsuitable (the shot also contains the Player launcher and a blank loaded page); not referenced by any page. I could not delete it (rm refused in this session): delete it by hand or in the next task.

## cp4 Convert checkbox label height
Measured in the app at every config and both themes: 5 checkbox labels, min label height 20 (px), i.e. >= 20.

## cp5
`npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts" (165 commands, 154 menu entries). No source code changed, so typecheck/full test/build were not repeated (build was run for the harness: succeeded).

## Follow-ups
- Delete the unreferenced docs/help/browser/images/browser-view-mirage.png.
- A clean Browser help image needs the Player launcher closed and a loaded page (network); not done.
