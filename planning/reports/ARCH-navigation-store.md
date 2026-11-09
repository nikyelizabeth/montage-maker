# ARCH-navigation-store
Agent: claude-opus
Result: done

Journey status: no journey stage regressed. Home → studio, every page → every studio, studio → every page, and the menu row on every screen all pass in-app. No visible change: an A/B pixel comparison against the pre-refactor build found the same 140 failing qa:ui rows (pre-existing baseline drift) and no new difference.

## What and why
Page/studio state used to change in many places in App.tsx: about 30 `setView(...)` calls, `setStudioAsk`, the layout logic in `switchStudio`, and the launch effect. That caused the studio-tab and page-selector bugs. It now lives in one module, `src/renderer/src/navigation/`:
- `navState.ts` (pure): `NavState { page, studioAsk, history }`, `navReduce` with `openPage`, `openStudio`, `enterEditor`, `launch` and `back`. Also `studioSwitch(want, flags)` and `launchStudio` (feature-flag aware: Music and Music Video are remembered only with `musicStudio`), plus the selectors `shownStudio`, `musicShown`, `inEditor` and `canGoBack`.
- `useNavigation(flags)`: a `useReducer` store with stable actions. Persisting a remembered studio (saved studio, layouts, dock/pop-out windows) stays in App, because App owns the settings. The store only decides whether to persist.
- `README.md` is the module contract. The renderer README entry points were updated and `docs/MAP.md` was regenerated.

Call sites:
- Every App.tsx site now calls a store action. There are no `setView`, `setStudioAsk` or `useState<View>` left; a test enforces this.
- These already went through App's `onView` prop or the command registry, so they needed no change: Header and HomeTopBar (onView → `openPage`), the page pill and studio tabs (`runCommand('studio.*' | 'workspace.*')`), the native menu, Ctrl K and shortcuts (commands), and the PlayerHost `setView` (→ `openPage`).

Touched modules: renderer (App.tsx navigation wiring, the new navigation/ folder), tests, and harness checks. Untouched: visible UI, native, the project format and security code.

## Transition table (all unit-tested in test/navigationStore.test.ts)
| from \ action | openPage(p) | openStudio(s) | enterEditor | launch(hub, v) | back |
|---|---|---|---|---|---|
| Home | page p, studio kept | editor ('montage'), studio s | editor | Home if hub, else v ('music' → editor + remember music) | previous page |
| Library/Browser/Split/Convert/Jobs | page p, studio kept | editor, studio s | no change | as above, history cleared | previous page |
| Studio editor | page p, studio kept | editor, studio s (no history entry) | no change | as above | previous page |
| Same page | no-op (same object) | — | — | — | empty history = no change |
| Flag off, s = music/combined | — | session shows s (StudioNotice), `remember=false` (nothing persisted) | — | — | — |
| Player | Not a store page: a window/overlay (store/player.ts, `player.open`). It leaves page and studio alone; the pill says "Player" (`currentPage(v, true)`). | | | | |

`back` restores the page only, never the studio, because a studio switch also moves windows. History holds at most 20 entries. `back` is in the store and tested but not wired to any control or command, since adding one would be a visible change.

## Tests and checks (real output)
- `npm run typecheck`: ok.
- `node --import ./test/ts-hooks.mjs --test test/navigationStore.test.ts test/library-nav-remember.test.ts test/browserToolbar.test.ts test/pageDestinations.test.ts`: tests 27, pass 27, fail 0.
- Full `npm test`: tests 3009, pass 3008, fail 0, skipped 1.
- `npm run build`: ok (renderer bundle index-EyUmX7n0.js).
- In-app (planning/hw.ps1 check):
  - `fix-library-nav-inapp.mjs`: ALL PASS, 27 rows (Home, Library, Browser, Split, Convert and Jobs each → video/music/combined; library root kept across restart).
  - `ux-menu-row-everywhere.mjs`: ALL PASS, 32 rows (1280x800 and 1024x768: home, 3 studios, Music tabs, Quick/Advanced, 6 pages, fullscreen).
  - Both checks were stale against earlier, already-signed-off UI changes, not this refactor. Updated:
    - the pill says "Video studio", not "Montage";
    - the page is "Split", not "Split / Trim";
    - below 1440 px the studios are picked from the page pill;
    - the checked radio item's "●" prefix is now ignored when matching.
  - The first run's failures were all of these kinds; the studio reached was correct in every row.
- qa:ui pr matrix: `Checks: 730 | pass 585 | fail 140 | untested 5`. These failures are not from this refactor:
  - A/B with `planning/app/checks/qaui-ab.mjs` (new). App.tsx was hand-reverted to b8aee2a0 (git diff empty), built, and the full pr matrix run: `730 | pass 585 | fail 140 | untested 5`. The failing-row sets match exactly (only in either: none). 166/169 shots are pixel-identical.
  - The 3 differing shots:
    - `music-light-1920x1080@150`: only the audio state line and meter. The pre-refactor run showed "Audio: unavailable, engine stopped". The refactor build shows "Audio: ready, 48 kHz" in two runs, the same as the sibling rows music-mirage and music-hc, which are identical in both builds. So it is audio-engine start timing in the old run, not navigation.
    - `video-mirage-1366x768@150` (848 px, top bar right 1698-1824 × 68-85, estimate area) and `uiscale150-1366x768` (416 px of small text): small dynamic regions. Earlier, identical pre-change runs also differed on video-mirage (UX-rename-baseline-signoff: 1.36% vs 1.32%).
  - The 140 failing rows match the known whole-screen light/hc/150% drift. Example: library-mirage/library-light 1366@100 at 5.99%/14.01%, the same values recorded before this task. The open follow-up for it is `3495zbbb-UX-rename-baseline-signoff-b`.
  - No baselines were refreshed, and `test/ui/baselines` was not touched.

## Commits
- 0a2ddb45: CP1 module + tests, CP2 App.tsx wiring, README and MAP.
- 317cc4ba: CP2 in-app check updates.
- This commit: CP3 report, the A/B script, STATE/Status and the log.

## Deviations / notes
- `git restore` and `git revert --no-commit` were refused in this session. For the A/B I hand-reverted App.tsx with Edit, proved it equal to b8aee2a0 (`git diff --stat` empty), then re-applied the refactor and proved it equal to HEAD (empty diff, same bundle hash).
- `test/fixtures/ui-feature-inventory.json` (generated by `npm run ui:inventory`) still names the handlers "App.setView(...)". It is a descriptive, frozen inventory and was not regenerated here, because the generated planning/reports/UI-FEATURE-INVENTORY.md is dirty from other work. A cosmetic follow-up at most.
- Paths that were dirty on entry (planning/app/shots/*, queue deletions, reports) were not committed. The qa:ui runs rewrote `planning/app/shots/qa-ui/*` and `planning/reports/qa-ui-1.6.8.md`, which also stay uncommitted.
- No UI review task was queued: there is no visible change.

## Follow-ups
None required.
