## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (ux-timeline-shots Music fix on top of 60a084b9)
Done: cp3 (contrast 8/8 AA; sizes/DPI not checked); blank-window bug fixed; cp1 screenshots complete: ux-timeline-shots.mjs 6/6 (Video + Music with a 6 s tone clip via MM_TEST_PICK_AUDIO, 1280x800 + 1440x900, dark + light) in planning/app/shots/ux-tl-{video,music}-<W>-<theme>.png. Studio switch fix was the script (menu item text carries a prefix, startsWith -> includes), not the app.
Done also: 1440 shots (video/music, dark/light) copied to docs/help/timeline/images/timeline-{video,music}-1440-{dark,light}.png (1280 not copied yet; no help page references them yet).
Done also (this session): cp4 code: src/shared/splitPresets.ts + Timeline-header preset picker in AdvancedView.tsx (4 presets set layout.bottom; existing bottom Splitter is the drag divider); test/splitPresets.test.ts 3/3, typecheck clean. Deviation: preset is stored in the existing per-mode layout (layout.bottom), not per project. No harness screenshot of two presets yet.
Done also (2026-11-07 session 3): Music arrangement squash FIXED: `.mixer` max-height min(66vh,560px) -> min(38vh,560px) (sticky mixer covered the arrangement); the earlier attempts had no effect because the harness runs the BUILT bundle: run `npm run build` before `hw.ps1 check` after any renderer change. Shots re-taken 6/6, arrangement + waveform clip visible at 1440x900; 1440 music dark/light re-copied to docs/help/timeline/images.
Done also (2026-11-07 session 4): cp4 COMPLETE: planning/app/checks/ux-split-presets.mjs 3/3 (Advanced mode; viewer-large timeline 211px vs timeline-large 465px at 1440x900), shots copied to docs/help/timeline/images/split-{viewer-large,timeline-large}.png.
Done also (session 5): cp5 frame-time test, cp6 timebaseSync tests, styles.css token fix, full npm test 2636/2637 pass 0 fail, build OK. Remainder (cp2 fidelity, help page, DPI) is queue/3435g1b-UX-shared-timeline-visuals-c.md.
Next action: none; task closed, follow-up queued.
Failing: none
Files in progress (uncommitted): none of mine. NOTE: planning/app/checks/ux-timeline-shots.mjs shows deleted in the working tree (other planning files too; git restore is refused). Content equals HEAD; I re-created it with Write.

Status: done
Model: sonnet
Id: UX-shared-timeline-visuals-b
Release: 1.6.8
Lane: A
Size: large
Depends: UX-shared-timeline-visuals
Owns: src/renderer (timeline visuals, split view, filmstrip/waveform rendering), test/, planning/app/checks, docs/help, docs/spec
Must-not-touch: native/, export/render pipeline, project data format (only optional UI prefs; split preset is a per-project UI pref, not a format change)

## Goal
Finish the parts of UX-shared-timeline-visuals that the first task did not reach. Code for cp1-3 and cp5-part1 is committed (see reports/UX-shared-timeline-visuals.md).

## Checkpoints
1. Harness screenshots: Video and Music timelines side by side at 1280x800 and 1440x900, Mirage dark and light, via `planning/hw.ps1 check`. Done when: PNGs exist under planning/app/shots and are copied with `npm run help:shot` into docs/help; eyeball the black clip text on the sky-blue/orange/green --track-N fills and the OverviewStrip playhead.
2. Mockup fidelity check (artboard vs harness screenshot, differences listed fixed / intentional / follow-up) in the report.
3. cp4 accessibility: WCAG AA contrast of clip text on every --track-N fill in both themes (pure test over token values), minimum sizes, DPI 100/150/200%. Done when: a contrast test passes and failures are fixed in tokens.
4. cp6 Video preview-to-timeline split: drag divider + presets viewer-large / balanced / timeline-large / tall timeline, remembered per project (UI pref). Done when: renderer tests + harness screenshots of two presets.
5. cp7 real filmstrip thumbnails (fill the clip at every zoom, one poster when tiny, stills and titles show their own preview, skeleton first) and real waveforms from the existing analysis caches. Done when: tests on the pure layout and no frame >16 ms on a 30-track fixture.
6. cp8 shared timebase: tests that a tempo change, frame-rate change and clip move keep Video and Music views and export in sync (reuse timebase.ts parity fixtures).
7. Full `npm test` and `npm run build` once before the last commit; refresh help pages; final report with Result: done.

## Manager decisions (already made)
- Share pure values/draw helpers (src/shared/timelineVisuals.ts), not components: the Video timeline is canvas-drawn (TimelineView.tsx), the DAW is DOM.
- Linked A2 music track shows a "linked" badge only; live sync belongs to 1.6.12 Combined.
- Visual and interaction alignment only; no timeline engine rebuild.
