# FIX-UX-one-page-selector-review (1.6.9)
Agent: claude-opus

## Journey status
Studio/page switching journey: ok (pill opens every studio and page; tabs open their studio; no regression). Harness `ux-one-page-selector-shots.mjs` 124/124.

## What / why
Fixes the two medium differences (and low D4) of planning/reports/UIREVIEW-UX-one-page-selector-left.md. Touched modules: `src/shared/pageDestinations.ts` (new pure `studioTabStates`, `pillDotColour`), `src/renderer/src/components/Header.tsx` (`studioTabs(show, page)`, `pagePill` dot), `src/renderer/src/styles.css` (`.project-studio` hint), test, shot script, DESIGN-DECISIONS.
- D1: on a page bar no studio tab is checked (no `active`, aria-checked=false). The open project's studio keeps the roving tab stop (tabIndex 0) and a 5 px `--accent-2` dot, title "... (studio of the open project)". Clicking a tab still runs `studio.<id>`.
- D2: `studioTabs` no longer returns null for `combined`. Music Video Studio shows Video | Music | Music Video, Music Video checked. Width rules = Video's: Advanced bar from 700 px, Quick bar from 1440 px. Measured 0 clipped bar elements at 1366x768 and 1440x900 (Advanced, mirage + light) and 1440x900 Quick.
- D4: pill dot colour from existing tokens: Video `--track-5` (blue), Music `--mirage-pink`, Music Video `--mirage-violet`, pages `--muted`, Browser `--ok`. Codex decision: no "studio blue" token exists; `--track-5` is the existing blue token, so no new raw colour.

## Board vs app (images read: MainV3.png, VideoEditorV3.png, BrowserV3.png; app shots below)
| element | board | app | status |
|---|---|---|---|
| D1 tabs on a page bar | n/a (BrowserV3 has no tabs; pill names the page) | ops-library-mirage-1440x900.png, ops-browser-light-1440x900.png: no tab pressed, "• Video" hint dot | fixed |
| D2 Music Video Studio tabs | MainV3: 3 tabs, current active | ops-musicvideo-advanced-mirage-1440x900.png, ops-musicvideo-advanced-light-1366x768.png: Video / Music / **Music Video** active | fixed |
| D2 Music Video Quick 1366 | n/a | ops-musicvideo-mirage-1366x768.png: no tabs (same rule as Video Quick <1440) | as decided (width rule) |
| D4 pill dot | MainV3 pink (Music), VideoEditorV3 blue (Video), BrowserV3 green (Browser) | Music pink, Video blue, Music Video violet, Browser green, Library grey | fixed |
| Tab label "Combined" | MainV3/VideoEditorV3 | "Music Video" | owner rename 15:41, not a difference |
| Light theme: project-studio tab looks slightly lighter than the other two | n/a | ops-browser-light-1440x900.png | low, left as is (hint only, no pressed border/underline) |

## Tests
- `node --import ./test/ts-hooks.mjs --test test/pageDestinations.test.ts`: tests 6, pass 6, fail 0.
- `npm run typecheck`: ok (no output from tsc).
- `npm run build`: built ok.
- `node planning/app/checks/ux-one-page-selector-shots.mjs`: 124/124 passed.

## Commits
- da458516 CP1 code + tests
