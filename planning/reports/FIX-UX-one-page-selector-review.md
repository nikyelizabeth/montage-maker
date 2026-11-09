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

- `npm run qa:ui -- --update-baselines` (pr matrix): Checks 730 | pass 725 | fail 0 | untested 5 | blocking 0.
- `node planning/app/checks/baseline-pixel-diff.mjs`: 168 rewritten, 168 changed in pixels. Committed only the 16 rows whose diff box lies in the studio bar: browser-{hc,light,mirage}-{1366x768,1920x1080}@{100,150} (bbox y 37-63 / 57-93: tabs no longer pressed, green dot), combined-mirage-1366x768@100 (34 px at 58,49-63,54: pill dot), combined-mirage-1920x1080@150 (86,57-1160,93: Music Video tabs), music-{hc,mirage}-1366x768@100 (142 px at 57,47-663,55: pill dot). The other 152 rows show whole-screen drift (home, gallery, settings, profile, dialogs too, which this change does not touch): restored.
- `node planning/app/restore-baselines.mjs`: 152 changed, 152 restored to HEAD, 0 still differ; `git status -- test/ui/baselines` clean.
- `npm test`: tests 2994, pass 2993, fail 0, cancelled 0, skipped 1.
- `npm run build` ran after the last source change (CP1); CP2-CP4 changed no source.

## Commits
- da458516 CP1 code + tests
- 00d5a59f CP2 shots + harness + table
- 3d1f8887 CP3 16 studio-bar baselines
- CP4: this report, review queue file, log (see CODEX-LOG)

## Follow-ups
- Review queued: planning/queue/3451yi1x1b-UIREVIEW-FIX-UX-one-page-selector-review.md.
- Not done (manager items, unchanged): M-1 Video Studio extra top-level menus, M-2 "···" beside AI; 152 drifting qa:ui baselines.

## Deviations
- Library/Split/Convert/Jobs page-bar baselines also change in the bar from D1, but their rows drift over the whole screen for unrelated reasons, so they were not refreshed (refreshing would hide the unexplained drift). qa:ui still passes them within tolerance.

Result: done
