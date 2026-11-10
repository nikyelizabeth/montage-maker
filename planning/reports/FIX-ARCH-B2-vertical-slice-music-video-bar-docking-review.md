# FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review

Agent: claude-opus
Result: done
Commits: f81bbd4e (code, test, harness, shots, MAP), plus this report commit.

## Journey status
Music Video with a song: the studio bar now keeps **Export video**, **More** and **AI** inside the window at 1024/1366/1440/1920 in mirage, light and hc. At 1440 x 900 the bar had been about 170 px too wide, pushing those three off the right edge. The preview toolbar stays on one line at 1024 x 768. Before the fix it wrapped onto 3 lines and showed a horizontal scrollbar. No other journey stage changed. With no song, the bar is unchanged (parity test).

## What and why
1. **High: Export video clipped with a song (UIREVIEW #1).** Reproduced first with the new check `planning/app/checks/arch-b2-song-bar.mjs` (Demo Combined via `fixture:demo --kind combined`). Before the fix, all three themes at 1440x900 gave `clipped: Export video,More ▾,AI; bar overflow-x`. Measured centre slot: 592 px (transport with « 1x » 298, TIMECODE 129, BAR|BEAT|TICK 148). The fit budgeted 314 px.
   - **Origin:** predates B2. `test/studioRegistry.test.ts` proves `studioBarLayout` gives the same output as the frozen pre-B2 algorithm for every no-song input. That algorithm never budgeted the song-only items. Codex decision: I relied on this exact oracle and did not build `00b686e3^` in a second worktree.
   - **Fix** (`src/shared/headerLayout.ts`, `src/shared/studioRegistry.ts`):
     - New input `StudioBarLayoutInput.song`. With a song, the centre slot is budgeted from measured widths (`HEADER_WIDTHS.songCentre`). That includes the « 1x » rate buttons, which TransportBar draws once both counters push the slot past 560 px.
     - New give-way item `bars` (BAR|BEAT|TICK). It goes right after Quick|Advanced, before the timecode, in `BAR_HIDE_ITEMS` and in the Music Video descriptor's `hideOrder`.
     - The timecode giving way also hides `bars`, because CSS hides both together.
     - Output `bars?` appears only when `song` is set, so no-song results stay deep-equal to the pre-B2 oracle.
   - **Wiring:**
     - `Header.tsx` derives `song` with the same condition as PreviewPlayer's tempo map: the music section has clips.
     - `HeaderStudioBars.tsx` sets `data-bars` on the slot.
     - `styles.css` hides `.bar-counter` when `data-bars="off"`.
2. **Medium: preview toolbar wraps at 1024 (UIREVIEW #2).** The toolbar is PreviewPlayer's, which Video also uses (G2 must not touch Video).
   - Scoped to Music Video: `AdvancedView` sets `data-studio="combined"` only when `combined`. Video's DOM gets no attribute.
   - CSS on `.advanced[data-studio='combined']`:
     - Tool labels get `white-space: nowrap`.
     - The preview becomes a size container. At 620 px wide or less, "+ Add panel" and "Draw panel" turn into icon buttons (⊞ / ⬚). Their text stays the accessible name and their tooltips are unchanged.
     - Icon padding and gaps are tightened (tokens `--space-1/2`). No feature is hidden or moved.
   - Codex decision: I used CSS-only icons rather than a new prop on PreviewPlayer, so the Video path stays byte-identical.

Touched modules: shared header layout (`src/shared/headerLayout.ts`), studio registry (`src/shared/studioRegistry.ts`), renderer Header / HeaderStudioBars / AdvancedView (the Music Video path only), and styles.css (new rules scoped to Music Video plus one `data-bars` rule). No saved format, shortcut, native code or baseline changed.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/studioRegistry.test.ts test/headerLayout.test.ts test/uxLabelsShortlabel.test.ts test/studioBarAi.test.ts`: `tests 26, pass 26, fail 0`.
  - New test: `song loaded: Export video, More and AI stay inside the Music Video bar at 1024-1920 (AI on/off)`. It checks the drawn width from measured item widths at 1024/1100/1280/1366/1440/1600/1920, with AI on and off.
  - The existing test `parity: studioBarLayout equals the pre-B2 algorithm for every studio, width 0-2600, AI on/off, name widths` still passes.
- `npm run typecheck`: clean.
- `npm test` (full suite, CSS rule): `tests 3250, pass 3249, fail 0, skipped 1`.
- `npm run build`: OK.
- `npm run docs:map`: regenerated (1-line change).
- `npm run lint:boundaries`: WARN only, `ratchet ok`. The warnings are the existing cycles; nothing new.
- Harness `planning/hw.ps1 check planning/app/checks/arch-b2-song-bar.mjs`: **ALL PASS**, 12/12 (1024x768, 1366x768, 1440x900, 1920x1080 × mirage, light, hc).
  - 1440: `transport full, timecode off, bars off, estimate, Export video visible+full, ai true, more true, clipped [], overflowX false`.
  - 1920: `timecode on, bars on, rate true, ai true`.
  - 1024: `wrapped [], toolsOneLine true, toolsH 31, toolsW 415/415, pvScroll []`.
  - Results: `planning/app/shots/arch-b2-song-bar.json`.

## Self-check against the targets (images read)
I read `planning/reports/fidelity/combined-playhead.png` (before: "Expo" cut off at 1440, no More or AI) and the new shots `arch-b2-song-1440x900-mirage.png`, `arch-b2-song-1024x768-mirage.png`, `arch-b2-song-1024x768-hc.png` and `arch-b2-song-1920x1080-light.png`.

| Element | Target (SIGNOFF 2026-11-08 chrome / ux-guidelines) | App now | Status |
|---|---|---|---|
| Export video at 1440 with a song | Inside the bar, full label | "Export video" fully visible, then More ▾ and AI | fixed |
| AI / More at 1440 with a song | Visible | Both visible | fixed |
| Estimate chip before Export | Always ≥1024 | "Est. export: 4–17 s" at 1440/1920, "~4–17 s" at 1024/1366 | ok (short form at <1440 as before) |
| TIMECODE + BAR\|BEAT\|TICK | Shown when there is room | Shown at 1920 (and from about 1600). Give way at 1366/1440, leaving about 150 px of empty bar at 1440 | low: conservative fit (no-song static widths are pinned by parity). Not fixed |
| Preview toolbar 1024 | One line, no wrapped labels | One line: T+, ⊞, ⬚, zoom, 1:1, capture, save, focus, full screen. No scrollbar | fixed |
| Add/Draw panel at 1024 | Labelled buttons | Icon buttons with tooltips (labels at ≥ about 1100 px wide windows) | Flexible-tier change (icon + tooltip, allowed by the task) |
| 1024 bar | Pill, tabs, name, Play/Stop, estimate, Export, More | Same, AI in More (unchanged give-way) | ok |
| Themes | mirage/light/hc | All 12 harness rows pass. hc and light read visually | ok |

## Deviations / risks
- At 1024 the toolbar fits with 0 px to spare (415/415). At 125 %+ zoom it may overflow. This is a polish v5 item if the review sees it.
- The Video studio's preview toolbar can still wrap at 1024. I deliberately left it alone (G2); it belongs to Video's B3 migration.
- I did not re-run `arch-b2-slice.mjs` (the no-song bar). Its fit logic is pinned exactly by the parity test. The only DOM change on that path is `data-studio` on Music Video's `.advanced` and `data-bars="on"`. The 3503c review re-runs it.

## Follow-ups
- `planning/queue/3503c-UIREVIEW-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review.md`: the last review round (review-loop cap).

## Manager: notes
- The working tree was dirty on entry: many `planning/app/shots/*`, `planning/*.md` and deleted `planning/queue/*` files. I left them untouched and did not commit them.
