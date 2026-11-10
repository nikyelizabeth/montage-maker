# UIREVIEW-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review

Agent: claude-opus (independent reviewer; I did not build the fix)
Result: done
**Verdict: PASS (this fix round).** Both targeted findings are fixed: #1 high (Export video clipped with a song at 1440) and #2 medium (preview toolbar wrapping at 1024). Two new **medium** polish items remain, plus some lows. Under the review-loop cap these go to `planning/queue-hold/3465v5-ARCH-B2-song-bar-polish.md` (visual polish v5). No new fix task was queued.

Journey status: Music Video with a song loaded ("Demo Combined") now keeps **Export video**, the estimate chip, More and AI inside the studio bar at every tested size and theme. The preview toolbar stays on one line at the smallest window. The no-song bar and docking are unchanged (11/11). No journey stage regressed.

## Checks I ran myself (real output)
- `npm run build`: OK (electron-vite, main/preload/renderer built).
- `hw.ps1 check planning/app/checks/arch-b2-song-bar.mjs`: **ALL PASS**, 12/12. Highlights:
  - 1440x900 (mirage/light/hc): `transport full, timecode off, bars off, estimate 128, Export video exFull true, more true, ai true, clipped [], overflowX false`.
  - 1920: `timecode on, bars on, rate true, more false, ai true`.
  - "1024x768": `toolsOneLine true, toolsW 415/415, wrapped [], pvScroll []`, `ai false, more true`.
- `hw.ps1 check planning/app/checks/arch-b2-slice.mjs`: **ALL PASS**, 11/11: bar 1024/1366/1440/1920, fold left/right/bottom, splitter keyboard, timeline pop-out/dock, switch keeps layouts, preset builtin-combined-production.
- `node --import ./test/ts-hooks.mjs --test test/studioRegistry.test.ts test/headerLayout.test.ts`: `tests 17, pass 17, fail 0`. This includes `parity: studioBarLayout equals the pre-B2 algorithm ... width 0-2600` and `song loaded: Export video, More and AI stay inside the Music Video bar at 1024-1920`.

## What I read (images opened myself)
- Board: `planning/designs/concept/VideoEditorV3.png`. Previous review: `planning/reports/UIREVIEW-ARCH-B2-vertical-slice-music-video-bar-docking.md`. Fix report: `planning/reports/FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review.md`.
- All 12 app shots, each read:
  - `arch-b2-song-1024x768-{mirage,light,hc}.png`
  - `arch-b2-song-1366x768-{mirage,light,hc}.png`
  - `arch-b2-song-1440x900-{mirage,light,hc}.png`
  - `arch-b2-song-1920x1080-{mirage,light,hc}.png`
  - All of these were re-shot by my harness run above.
- Code diff `f81bbd4e`: AdvancedView.tsx, Header.tsx, HeaderStudioBars.tsx, styles.css, headerLayout.ts (`studioBarLayout` lines 113-209), studioRegistry.ts.
- Owner rules checked on every shot:
  - Menu row reads File Edit View Media AI Tools Window Help.
  - Pill says "Music Video studio", tabs are Video | Music | Music Video, status bar says "Music Video Studio".
  - The estimate chip sits right before the pink Export video.
  - The AI gradient button is present at ≥1366. At 1024 it gives way into More, which is the existing designed give-way.
  - There is one page selector, on the left.
  - Tokens are used: the new CSS uses `--space-*` and `--font-sm`.
  - mirage, light and hc all render.

## Video studio unchanged (G2), checkpoint 2
I relied on code and test evidence; I did not take a new Video screenshot.
- `studioBarLayout` derives `song` as `!!inp.song && transport !== 'none'`. Video has no registered descriptor, so its transport is `'none'` and `song` has no effect.
- The parity test still passes (above).
- `AdvancedView` renders `data-studio` only when the studio is `combined`.
- The new container `mv-preview` is declared only under `.advanced[data-studio='combined'] .preview`, so the `@container mv-preview` rules cannot match in Video.
- The slice check `switch keeps layouts` PASS shows Video regions returning `docked`, with no combined card.

## Difference table (target: SIGNOFF 2026-11-08 16:03/17:28 chrome, board intent, previous review)
| # | Element | Target | App (after fix) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Bar with song, 1440x900 (prev. #1 high) | Estimate chip, pink Export video, More, AI all inside the bar | Pill, tabs, "Demo Combined", Saved, ◀ ▶ ■ ⏮ ⏭, 1x▾, "Est. export: 4–17 s", **Export video**, More ▾, AI. All 3 themes | Fixed | none |
| 2 | Preview toolbar, smallest window (prev. #2 medium) | One line, no wrapped labels | One line: T+, ⊞, ⬚, −, Fit 10%, +, 1:1, capture, save, focus, full screen. No scrollbar | Fixed | none |
| 3 | Bar with song, 1366x768 | Same chrome | "~4–17 s" chip, Export video, More, AI. Timecode and BAR\|BEAT\|TICK hidden | Matches the existing short-chip give-way | none |
| 4 | Bar with song, 1920x1080 | Counters shown when there is room | TIMECODE 00:00:00:00, BAR\|BEAT\|TICK 001\|1\|000, « 1x », Est. export, Export video, Quick\|Advanced, AI. No More (nothing gave way) | ok | none |
| 5 | Timecode with song at 1440 | Shown when there is room. Without a song it shows at 1440 (slice check `timecode on`) | Hidden. About 155 px of empty bar sits between "1x▾" and the estimate chip (read off the 1440 shots). The measured timecode block is 129 px | Adding a song removes the timecode at a common laptop width even though it would fit. The fit budget is too conservative (builder logged this as low) | **medium** → v5 |
| 6 | "Draw panel" compact icon (⬚), light theme | Readable icon in every theme (all-themes rule) | `arch-b2-song-1024x768-light.png`: the ⬚ glyph is a very faint thin outline and hard to see. Mirage/hc are readable but small | Low legibility, and the glyph does not suggest "draw a panel" | **medium** → v5 |
| 7 | "+ Add panel" compact icon (⊞) | Clear icon | ⊞ in all themes. The tooltip (`AddPanelButton` `title={st.title}`) is unchanged | ok, but see UX table on the accessible name | low |
| 8 | BAR\|BEAT\|TICK give-way | Reachable when hidden | `bars` gives way with no More entry (headerLayout `bars()` pushes nothing to `overflow`). The ruler still shows bar numbers | No bar-counter route at ≤1440 with a song | low |
| 9 | "1024x768" evidence | Window at 1024 | Shots are 1100 px wide (`src/main/index.ts:870 minWidth: 1100`). The harness `bar` width is 1100 | Pre-existing min-width. The "1024" rows really test 1100 px | low (evidence label) |
| 10 | Timeline Main lane at 1920 | Thumbnails fill clips | Light-blue filler segments between thumbnail tiles at 1920 (all themes) | Pre-existing thumbnail tiling, not touched by this fix | low (out of scope) |
| 11 | Board VideoEditorV3 intent (Edit/Color/Export tabs, smart assists, Lock/M/S/FX headers) | Board | Music Video keeps the signed-off CombinedV5 layout, because owner chrome decisions supersede the board | Unchanged since the 1.6.9 sign-off | none (pre-existing) |

## MISSING (stated reasons, not failures)
These are unchanged from the previous review: Snap cuts to music, the suggested-cut popover, hint chips, Share, and the Lyrics/Multicam/Pulse/Beat-marker lanes. No backing feature exists yet, and this fix neither adds nor removes any of them.

## UX check (philosophy addendum)
| Finding | Where | Severity |
|---|---|---|
| No duplicate on-screen controls: exactly one Export video (`exports: 1`) at every size, and one page selector | bar | ok |
| Primary action (Export video) is always visible and never clipped (`exFull true`, `clipped []` 12/12) | bar | ok |
| Wasted space against hidden counters: about 155 px empty at 1440 while TIMECODE gives way (#5) | bar 1440 | medium → v5 |
| Compact ⬚ "Draw panel" icon is unclear, and nearly invisible in light (#6). Its tooltip is long and clear. The visible text stays in the DOM at `font-size: 0`, but the CSS `::before` glyph is also included in Chromium's computed name, so screen readers may hear "⊞ + Add panel" / "⬚ Draw panel" | preview toolbar ≤620 px | medium (visual) / low (a11y name) → v5 |
| Fragile selector: `.preview-tools > button[aria-pressed]:not(.icon-btn)` turns ANY future plain toggle button in that row into ⬚ | styles.css (Music Video container) | low → v5 |
| Toolbar fits at 0 px spare (415/415). At 125 %+ scale it will likely wrap or clip again. Not tested here | preview toolbar, small window | low → v5 (check at 125/150 %) |
| At ≤1440 Quick\|Advanced is in More, and at the smallest window AI is in More. This is the designed give-way order recorded in the descriptor (Flexible tier) | bar | low (unchanged) |
| Keyboard/focus: no focus-order change in this diff, and the slice splitter keyboard check still PASSes | — | ok |
| Builder deviations: icon-only buttons at narrow preview width are Flexible tier and recorded with a reason in the fix report. No Protected-tier item (brand, Export, estimate, AI) was moved | — | ok |

## Deferred (queue-hold, review-loop cap)
- `planning/queue-hold/3465v5-ARCH-B2-song-bar-polish.md` covers #5 timecode fit at 1440 with a song, #6 Draw/Add panel compact icons (light legibility, glyph meaning, accessible name), the fragile selector, and a 125/150 % check of the toolbar.

## Commits
- This review commit: report, queue-hold item, task Status, STATE and log line. No product code, tests or baselines were changed.

## Manager: notes
- The working tree was dirty on entry: many `planning/app/shots/*`, `planning/*.md` and other planning files. I left them untouched and did not commit them, except that my harness re-runs rewrote the 12 `arch-b2-song-*` shots and `arch-b2-song-bar.json` (plus the arch-b2-slice outputs). I did not commit those either.
