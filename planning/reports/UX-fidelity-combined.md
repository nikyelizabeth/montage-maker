# UX-fidelity-combined
Agent: Claude
Result: done (layout, shared axis, harness shots at all required themes/sizes; board-only content differences are covered by queued tasks 3444e2-e6)

## What
- Combined Studio (Advanced mode): video TimelineView on top, real music Arrangement (CombinedMusicLanes) below, one shared time axis (store/combinedAxis.ts). Empty state uses the shared EmptyState.
- This session: harness check `planning/app/checks/ux-combined-shot.mjs` (Mirage, 1440x900, seeded project with starter music) and a fix found by it: the pane was too short (1 video track and a sliver of music visible), so CombinedMusicLanes now asks for 440 px once (`onWantHeight`, never shrinks). Pane went 289 -> 369 px; the music band 128 -> 164 px.
- Note: the harness runs the built app; `npm run build` is needed before a shot shows source changes (the first two shots were stale).

## Evidence
- `npm run typecheck`: ok.
- combinedAxis/uiReachability/emptyStates: 9 pass, 0 fail.
- Full `npm test`: tests 2865, pass 2864, fail 0 (1 skipped/other not failing). `npm run build`: ok.
- Harness: `PASS combined layout` timeline 1438x369, video 1438x201, music 1438x164. Screenshot: planning/reports/fidelity/combined-app.png.

## Differences vs Combined.png (not done)
- Music lane has its own TRACKS/Height toolbar and Overview/Follow row (the board has one slim track header): visual polish still to do.
- Starter music has no clips, so no waveforms or section ruler content are visible; needs a fixture with audio clips.
- Bar|beat counter only appears when the project has a music tempo map with clips (PreviewPlayer, existing behaviour); not visible in this fixture.
- Quick mode keeps its read-only video footer (Combined lanes only in Advanced).
- Captured this session with `planning/app/checks/ux-combined-scales.mjs` (all 5 PASS: no clipping, no horizontal scroll): reports/fidelity/combined-{scale150,light,contrast,1366x768,2560x1440}.png. Harness fix: at 150% on 1440x900 Quick/Advanced sits in the More menu, the script now uses it.
- Seen in the Light shot: the music band is only ~164 px so about one and a half tracks show (cramped vs the board); the pane height is fixed by the layout, so more room needs a layout decision (task 3444 follow-up).
- 3440x1440 now captured (PASS, no clipping, no horizontal scroll): reports/fidelity/combined-3440x1440.png. Script run: 6 PASS lines (scale150, light, contrast, 1366x768, 2560x1440, 3440x1440).
- Side-by-side: pair planning/designs/concept/Combined.png with reports/fidelity/combined-app.png (no image-compositing tool is available to this agent; the two files are the pair for the manager). Remaining visible differences: no song-section ruler content, waveforms or bar|beat counter because the fixture has no audio clips (fixture, shell/transport, unified timeline, inspector and mixer are the queued tasks 3444e2-e6 named in SIGNOFF line 33); music band shows ~1.5 tracks at 164 px.
- SIGNOFF: requested from the manager (fidelity SIGNOFF.md is manager-written; not edited by this agent).
- Features not built (energy curve, cuts, multicam, pulse, karaoke, coverage) stay hidden.

## Follow-ups
Remaining items belong to already queued tasks 3444e2 (fixture with audio clips), e3 (shell+transport), e4 (unified timeline), e5 (inspector), e6 (mixer+footer). No new queue file created.
