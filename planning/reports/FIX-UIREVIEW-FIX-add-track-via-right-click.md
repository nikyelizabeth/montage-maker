# FIX-UIREVIEW-FIX-add-track-via-right-click

Agent: Claude

## What / why
Fixes the findings in `UIREVIEW-FIX-add-track-via-right-click.md`.

1. **Empty hint invisible (medium) — fixed.** Root cause: `.arr-add-track-hint` was centred inside the full-width (about 2576 px) scrolled lane, so the text sat at x≈1217 against a 1366 px window and was dim `--muted` grey. Now `position: sticky; left: 0`, left-aligned, `width: max-content`, `var(--text)` at 0.85 opacity (`src/renderer/src/styles.css`, `.arr-add-track-hint` only). Shot `planning/reports/FIX-add-track-via-right-click/music-empty-hint-1366.png` shows "Right-click to add a track" at the left of the Music lane. Harness asserts the text range is inside the viewport (measured l=16, r=158, vw=1366) with a non-zero size and colour rgb(230,232,238).
2. **Open menu evidence (medium) — fixed.** New shots `music-lane-context-menu-1366.png` and `music-header-context-menu-1366.png` show Add track ▸ open with Audio track, MIDI / Instrument track, Drum / Pads track, Bus and Return. The harness asserts all five kinds are listed and that Esc closes the menu (both menus: `closedByEsc: true`).
3. **Music Video in-list add row (medium) — Codex decision: the Video-lane "+ Add track" row and group "+" stay.** Reason: they live in the canvas `TimelineView.tsx`, outside this task's `Owns`, and removing them is not a cheap safe change. They already open the same DAW choices through `runDawAddTrack` (`TimelineView.tsx:936`). The Music lanes in Music Video have no in-list add control (harness: `laneBtns 0, trackBtns 0`, 4 music lanes). A visible Music-lane list shot with the Video group scrolled away was not taken, so I am not claiming it. A follow-up is below.
4. **Registry check:** the right-click menu, the toolbar `AddTrackButton`, the Video timeline row and the Mixer all call `runDawAddTrack`/`DAW_ADD_TRACK_CHOICES` from `src/renderer/src/store/musicAddTrack.ts`, so there are no separate handlers. The "Start your song" strip text is in `MusicWorkspace.tsx` (outside Owns), so it is not changed.
5. **Light theme:** not shot. The hint now uses the `--text` token, which is theme-aware, but I did not look at Light or the other themes. This is untested, not passed.

Also fixed: `planning/app/checks/fix-add-track-via-right-click.mjs` always switched to `..\montage-maker-laneb` when that folder had a build. That folder holds an older build, so the first run here tested stale CSS. It now always uses this worktree.

## Tests (real output)
- `npm run typecheck`: clean (no errors).
- `npm run build`: built.
- `node --import ./test/ts-hooks.mjs --test test/musicAddTrack.test.ts test/uxMusicAddAudioVisible.test.ts test/menuDismiss.test.ts`: tests 24, pass 24, fail 0.
- Harness `planning/hw.ps1 check planning/app/checks/fix-add-track-via-right-click.mjs`: every line PASS, ending `DONE all pass`.
- Full `npm test` not run (CSS-only change to one rule plus harness; not a token change).

## Follow-ups (review-loop cap: one fix round, so these go to hold)
- Video-lane "+ Add track" row and group "+" in Music Video (`TimelineView.tsx`): decide whether to drop them in favour of right-click only.
- "Start your song" strip wording when tracks exist (`MusicWorkspace.tsx`).
- Hint in Light/High-contrast themes.

Manager: delete — none.

Result: partial (items 3 and 5 and the strip rename remain; main findings fixed and verified). The planned review `3481a12b21b-UIREVIEW-FIX-UIREVIEW-FIX-add-track-via-right-click` follows.
