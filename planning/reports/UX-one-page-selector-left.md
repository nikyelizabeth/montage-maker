# UX-one-page-selector-left — one page selector, always at the left

Agent: claude-opus
Result: done
Commits: a033dd6e (CP1 code, tests, tour, help, design decision), f63b253e (CP2 baselines), plus the report commit.

## Journey status
Switching between studios and pages works from every studio bar in one place. In-app, at 1366x768 and 1440x900, mirage and light, I went Video → Library → Browser → Music → Video → Home with the pill, then Home → Library with Home's tab. Every step passed. No journey regressed: Home's tabs, the studio tabs, Ctrl K and the qa:ui harness navigation all still reach every page.

## What and why
Owner 2026-11-08 23:09: Library/Browser-type pages showed a new centred "<Page> ▾" menu while the left side already had the studio switch. That is two selectors for one job.
- `src/shared/pageDestinations.ts` (new, pure): the one page list (Home, Library, Player, Browser, Split, Convert, Jobs). Each page opens through its registry command (`file.home`, `workspace.library|browser|split|convert|jobs`, `player.open`). `currentPage()` gives the page id, or null for a studio.
- `src/renderer/src/components/HomeTopBar.tsx`: `TABS = PAGE_DESTINATIONS`. Tabs run the registry command; they look the same as before.
- `src/renderer/src/components/Header.tsx`: one `pagePill(page)` builds the "● <name> ▾" pill (class `studio-pill`, aria-label "Page: <name> (switch studio or page)"). Its menu lists the 3 studios, a separator, then the 7 pages. The pill sits at the left of the Video/Music Video studio bar, the Music bar, the Player bar ("● Player ▾", was "● Player studio ▾") and the page bar (Library/Browser/Split/Convert/Jobs, Video Quick). The centred page menu (`studio-bar-title`) and the old studio-only menus are removed. The centre shows only the project name + save status. The Video | Music | Music Video tabs stay beside the pill where they were. Exception: Video Quick below 1440 px hides them, because the AI button was clipped by ~20 px at 1366x768. The pill still lists the studios there. Home keeps its tab row with no pill.
- `src/shared/tours.ts`: the Quick tour's "Pages" step now targets `.studio-pill` with true text. It used to point at the removed menu.
- Help: `docs/help/settings/switch-studios-and-pages.md` (new, 2 real shots), linked from `docs/help/README.md`.
- `planning/design/DESIGN-DECISIONS.md`: entry added. `docs/MAP.md` regenerated.

Touched modules: src/shared (new pure module, tours text), renderer components Header/HomeTopBar. No IPC, project format, security or menu-row change.

## Tests and checks (real output)
- `npm run typecheck`: clean (no output).
- `node --import ./test/ts-hooks.mjs --test test/pageDestinations.test.ts test/library-nav-remember.test.ts`: tests 7, pass 7, fail 0. The new test checks that every page appears exactly once, that each command is in the registry, that there is one pill with no centred menu, that 4 bars use the pill, and that the pill menu lists studios + pages once.
- `npm test`: tests 2991, pass 2990, fail 0, skipped 1.
- `npm run build`: ok.
- `npm run docs:map:check` was stale after the new file. `npm run docs:map` regenerated it (1316 files), and the result is committed.
- In-app: `node planning/app/checks/ux-one-page-selector-shots.mjs` gave **92/92 passed**. It checks 1 pill at x=44 with 0 centred menus on video, video-advanced, library, browser, music; 10 menu items (3 studios + 7 pages, each once); the pill is tabbable; 0 clipped bar elements; Home has its own tab row and no pill; ArrowDown in the pill menu moves Video Studio → Music Studio (role menuitemradio).
  - First run: Video Quick at 1366x768 had 1 clipped element (AI button). Fixed with the <1440 px tab rule, then re-run.
- `npm run qa:ui -- --update-baselines` (pr matrix): `Checks: 730 | pass 725 | fail 0 | untested 5 | blocking 0`.

## Baselines
`node planning/app/checks/baseline-pixel-diff.mjs` (new) compares each rewritten baseline against HEAD in pixels. Result: 168 rewritten, 168 changed. Only 14 rows changed solely inside the studio bar (bbox y 34–66 @100 / 52–98 @150): all 12 `browser-*` rows, plus `combined-mirage-1366x768@100` and `combined-mirage-1920x1080@150`. I committed those 14 (cause: the pill replaces the centred menu / the old Music Video menu).

The other 154 rows show whole-screen diffs, including `home-*` and `gallery-*`, which this change does not touch. Those diffs are environment drift, not this change, and the same issue the previous task reported (32 non-browser rows failing at 1366@100). Their real studio-bar change is therefore not in a committed baseline yet. `node planning/app/restore-baselines.mjs`: `154 changed, 154 restored to HEAD, 0 untracked moved, 0 mismatches, 0 still differ`.
- **Manager item (before the 1.6.9 QA gate):** find the cause of the whole-screen baseline drift (candidates: the uncommitted `planning/app/checks/qa-ui-harness.mjs` / `lib/fresh.mjs` changes from another session, fixture/theme wash). Then refresh all rows once with a stated cause. Until then a compare run will flag the studio bar of video/music/library/convert/split/jobs/player and the dialogs too.

## Self-check against the boards (images read)
Boards: planning/designs/concept/VideoEditorV3.png, BrowserV3.png. App: ops-video-mirage-1366x768.png, ops-video-advanced-mirage-1366x768.png, ops-browser-mirage-1366x768.png, ops-library-light-1440x900.png, ops-music-light-1440x900.png, ops-home-mirage-1440x900.png, baseline combined-mirage-1366x768@100.png.

| element | board | app | status |
|---|---|---|---|
| left selector | "● Video studio ▾" pill after the mark | "● Video studio ▾" pill at x=44 | fixed (matches) |
| studio tabs | Video / Music / Combined beside pill (VideoEditorV3) | Video / Music / Music Video beside pill (hidden in Video Quick <1440 px) | matches; <1440 Quick deviation recorded |
| page selector on Browser | "● Browser studio ▾" pill, no second menu | "● Browser ▾" pill + studio tabs, no centred menu | fixed; "studio" dropped because Browser is a page, not a studio; tabs kept (task: keep where they were) |
| centre | project title + Saved | project name + Saved, no page menu | fixed |
| Browser breadcrumb "Home · Library · Player · Browser · Documents" (tab row, right) | shown | not shown (it was not there before this task either) | MISSING: outside this task's Owns (Browser panels); the pill covers the same destinations |
| Home | own tab row | own tab row, no pill | matches |

## Deviations
- `src/shared/tours.ts` and `docs/help/*` were edited outside the Owns line. Needed for a truthful tutorial and help page (HD-1/2): the tour pointed at the removed control.
- `currentPage()` lives in the same new shared module (in Owns: "shared page list module").

## Follow-ups
- `planning/queue/3451yi1x1-UIREVIEW-UX-one-page-selector-left.md` (queued).
- Manager item: qa:ui baseline drift (above).

Pre-existing dirty paths on entry (not mine, not committed): planning/app/checks/qa-ui-harness.mjs, planning/app/checks/lib/fresh.mjs, planning/app/checks/ux-estimate-ai-shots.mjs, scripts/qa-ui/control-allowlist.json, many planning/app/shots/*, planning/queue deletions, planning/reports/* (qa-ui-1.6.8.md was overwritten by this run's qa:ui again), CURRENT-RULES.md.
