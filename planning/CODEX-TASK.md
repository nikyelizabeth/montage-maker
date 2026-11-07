## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (1.6.8 UX-shared-timeline-visuals cp1a)
Done: cp1a (src/shared/timelineVisuals.ts: RULER_H, TICK_STEPS, tickStepFor, tickLabel; Video canvas ruler uses it; test/timelineVisuals.test.ts 2/2, typecheck clean); cp1b-part1 (Arrangement imports shared RULER_H=18 instead of its own 26; typecheck clean; harness screenshot of the DAW ruler not yet taken)
Also done: cp1b-part2 (timelineVisuals KIND_TRACK_SLOT/kindTrackVar; Video clips now use --track-N palette colours; timelineVisuals 3/3, typecheck clean; no harness screenshot yet, black clip text on sky-blue/orange/green is the thing to eyeball)
Also done: cp2-part1 (pure overview-strip geometry in timelineVisuals.ts: overviewBlocks/overviewViewBox/overviewTimeAt/overviewScrollFor; timelineVisuals 4/4, typecheck clean; no UI component wired yet)
Also done: cp2-part2a (components/OverviewStrip.tsx + .tl-overview CSS; mounted above the Video timeline in TimelineView with an Overview hide toggle kept in localStorage mm.timelineOverview; typecheck clean; playhead line only moves on re-render, no harness screenshot yet)
Also done: cp2-part2b (OverviewStrip mounted above the DAW arrangement via ArrangementOverview in music/Arrangement.tsx, shares the mm.timelineOverview toggle; typecheck clean; no harness screenshot yet)
Also done: cp3-part1 (shared TRACK_BAND_W/trackSlotVar in timelineVisuals; Video label column draws a coloured band per row, Arrangement header falls back to the palette slot; timelineVisuals 5/5, typecheck clean; no harness screenshot yet)
Also done: cp3-part2 (shared clipFillAlpha; Video music clip uses it and the accent selection stroke like the DAW; timelineVisuals 6/6, typecheck clean; no harness screenshot yet)
Also done: cp5-part1 (test/timelineConsistency.test.ts 2/2: timeline components import shared/timelineVisuals, nobody redefines RULER_H/TICK_STEPS; typecheck clean)
Next action: harness screenshot of Video + DAW timelines (hw.ps1 check), then cp4 contrast/DPI, split-view cp6+ and report as follow-up queue files if usage runs short. Note: Video timeline is canvas-drawn (TimelineView.tsx ~3900 lines), the DAW is DOM, so share pure values/draw helpers rather than components.
Failing: none
Files in progress (uncommitted): none of mine (planning/ files dirty from the runner)

# Task

Status: ready
Model: sonnet
Id: UX-shared-timeline-visuals
Release: 1.6.8
Lane: A
Size: large (split into 3463b/3463c follow-ups yourself if needed)
Depends: DAW-UI-polish
Owns: src/renderer (shared timeline primitives, theme tokens, Video Studio timeline visuals, DAW timeline visuals), test/, planning/app/checks, docs/help, docs/spec
Must-not-touch: native/, export/render pipeline, project data format (visual-only change; no saved-data changes except optional UI prefs)

## Goal
Owner 2026-11-07 03:27 PT: the Montage video editor timeline must match the newer DAW look (colours and everything) so timelines feel the same across the suite. Extends ADDENDUM-UX-SYSTEM-2026-11-06 (shared timeline primitives for Video, Music, Live, Capture) and docs/spec/<date>-daw-visual-identity.md from 3444.

## Checkpoints
1. Extract shared timeline primitives + tokens from the 1.6.8 DAW polish (ruler with bars/time, section/marker ruler, playhead, track header shell with colour band, clip body with name/gain/fades/waveform or thumbnails, selection, snapping guides, counter display, zoom/scroll behaviour) into one shared module used by both studios. Done when: both studios import the same components; lint:boundaries clean; a living catalogue entry per primitive (UX-SYSTEM dev catalogue).
2. Video Studio timeline adopts them: same track colour language (colour band, tinted clips, per-track colour picker), same header layout pattern (name, lock/mute/solo/visibility, compact/normal/expanded heights), same ruler/markers/playhead, same Mirage counter display (timecode/frames) and themes (Mirage / Studio Dark / Hardware). Video-specific content stays (thumbnails/filmstrips, video/audio track types, transitions, keyframe lanes). Done when: harness screenshots of Video and Music timelines side by side at 1280x800 and 4K, light and dark, show the same visual system.
3. No functional regressions: every existing Video Studio timeline test, harness check and Preview/export parity check passes unchanged; keyboard shortcuts unchanged; old projects open identically (only optional UI prefs added). Done when: full npm test + video harness checks + export parity pass.
4. Accessibility and readability: WCAG AA text contrast in both themes, minimum sizes per tokens, DPI 100/150/200%.
5. Consistency check: an automated check that flags timeline UI in any studio not using the shared primitives/tokens (so Live/Capture timelines adopt them later). Help pages/screenshots refreshed; report planning/reports/UX-shared-timeline-visuals.md, Status: done.

## Reference: DaVinci Resolve Cut page (owner 2026-11-07 03:28 PT; planning/designs/daw-references/resolve-cut-reference.png)
Layout/behaviour ideas only, Mirage look:
- Overview timeline: a thin full-length "whole edit" strip above the detail timeline (all tracks as coloured blocks, playhead, visible-range box; click/drag to jump/zoom). Shared primitive, so the DAW gets the same overview above the arrangement. Can be hidden.
- Colour-coded clips by kind/track (video, title, audio, adjustment, music) consistent with the DAW track-colour language; title clips visually distinct.
- Video clips show filmstrip thumbnails with the linked audio waveform drawn beneath in the same clip; speed-changed clips show their speed (e.g. 175%) and a speed indicator.
- Compact track header icon column (height toggle, lock, mute, visibility) with V/A track labels; red/accent for active/record tracks.
- Large viewer with an audio level meter beside it; transport centred under the viewer with a large Mirage counter at the right.
- Media pool grid with thumbnail badges (audio present, cloud/proxy/offline status) and clear filenames.
- Workspace switcher (Video / Music / Combined ...) remains at the top as today; keep it consistent with the DAW Arrange/Mix/Edit switcher styling.

## Manager decisions
- Visual and interaction alignment only; no timeline engine rebuild (that stays with the planned timeline work). Mirage identity per the 3444 design note; no copying of third-party themes/icons/fonts.
- Write remaining work as follow-up queue files yourself (CURRENT-RULES "Finishing a task").


Owner-shared concept mockup (2026-11-07 03:35 PT): https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG (Music Studio and Video Studio artboards: Mirage counter display, overview strip, colour-banded headers, tinted clips with waveforms/filmstrips, section markers, right-docked labelled-row mixer, MIDI Editor lower panel). Direction reference, not pixel spec; owner feedback on it wins.

Owner feedback on the concept (2026-11-07 03:38 PT; the concept is the design standard): add a user-adjustable preview-to-timeline split in Video Studio (drag divider + presets: viewer-large / balanced / timeline-large for projects with dozens of layers), remembered per project; real filmstrips/waveforms from the analysis cache; the A2 music track's link to Music Studio shows its live status (edits in Music Studio update the video timeline; covered by 1.6.12 Combined, show a linked badge now).

## Owner approval + refinements (2026-11-07 03:40 PT; planning/roadmap/DECISION-2026-11-07-visual-design-standard.md)
The concept is the APPROVED design standard. Add:
6. Adjustable preview-to-timeline split in Video Studio (drag divider + presets incl. "tall timeline"), remembered per project. Done when: renderer tests + harness screenshots of two presets.
7. Real waveforms with transients and real filmstrip thumbnails (from existing caches). 
8. Shared timebase: Video shows frames/timecode, Music bars/beats on one synchronized transport; tests that a tempo change, a frame-rate change and a clip move keep both views and the export in sync (reuse timebase.ts parity fixtures).


Manager 2026-11-07 03:46 PT: owner wants the design standard ASAP -> moved into 1.6.8 and run right after the mixer + DAW polish (order: MX-0, MX-1, MX-1b, DAW-UI-polish, shared timeline, app-wide design + themes), before the rest of 1.6.8.


## Mockup fidelity check (manager 2026-11-07 03:49 PT)
Build a demo fixture project that mirrors the mockup content (same tracks, colours, sections, clips; licence-clean generated audio/video), open it at 1440x900 in the Mirage theme, take a harness screenshot, and put it side by side with the concept artboard (https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG) in the report. List every visible difference as: fixed / intentional (with reason, e.g. real waveform, accessibility contrast, feature arrives in 1.6.12) / follow-up queue file. Target: layout, colours, type and spacing match; only data-driven or later-release items differ.

Owner-shared design review 2026-11-07 04:46 PT: apply planning/roadmap/DESIGN-REFINEMENTS-2026-11-07.md (sections relevant to this task are binding acceptance; responsive table section 5 applies to every screen you touch).


Owner UI/UX directive 2026-11-07 05:05 (roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md) is binding: use the 3435f2 component library/tokens and 3435f3 registries; preserve every feature (reachability test passes).


Owner 2026-11-07 05:10 PT (confirming): timeline and tracks must look like the mockups visually - real photo/filmstrip thumbnails on video clips and real waveforms on audio. Extra acceptance: thumbnails fill the whole clip at every zoom (more frames when zoomed in, one poster frame when tiny), still images and titles show their own preview, thumbnails/waveforms load progressively (skeleton first) and scrolling/zooming stays smooth (no frame >16 ms on a 30-track fixture); put the harness screenshot side by side with the mockup artboard in the report and list any visible differences with fixes.


Visual target added 2026-11-07 05:20 PT: Combined.dc.html on the concept canvas (Combined Studio music video page: Music/Video/Combined switcher, bar|beat + timecode + tempo/key counter, media pool, preview with lyric captions, inspector with Snap cuts to music Off/Beat/Bar/Section and Auto-cut section to beat, song-section ruler, lyrics lane, titles, B-roll and main video tracks with filmstrip thumbnails, beat-marker lane, song/vox/drums/bass waveforms, playhead). Combined workspace must follow it using the same shared timeline primitives.


Visual targets updated 2026-11-07 05:28 PT: Main.dc.html v2 (Music) and VideoEditor.dc.html v2 (Video) on the concept canvas: real waveforms with transients and per-frame filmstrips, section colour bands and song-energy overlay behind tracks, inline take/automation lanes, inspector + mixer drawer layout. Build the visual layer now; smart features (suggested cuts, transcript, ducking, chord detection etc.) are planned for 1.6.12 (roadmap/ADDENDUM-COMBINED-MUSIC-VIDEO-2026-11-07.md) - leave clean extension points, do not fake data.


Owner 2026-11-07 05:32 PT: also SE-6 (render-status line above ruler: green plays smoothly, amber needs render; red "Nf out of sync" badge on clips whose linked audio drifts) - see concept boards v2.1. Show real state from the render cache / sync offset; never fake.
