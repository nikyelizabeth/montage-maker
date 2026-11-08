## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (1.6.8 UX: Combined Studio shared time axis)
Done: cp1 part 1 - Combined timeline slot = video TimelineView on top + CombinedMusicLanes (real Arrangement of project.music, shared EmptyState COMBINED_MUSIC_EMPTY when no music) below; CSS .combined-*.
Done: cp1 part 2 - shared time axis via store/combinedAxis.ts (TimelineView linkAxis publishes effective pps + scrollX, follows music zoom/scroll; Arrangement uses axis pps/scroll/label width when active). Playhead drawn by Arrangement uses same headerW. Not yet verified visually in the harness. Playhead of the video timeline vs music playhead are separate engines (video preview vs music transport): not merged.
Note (2026-11-08 later session, no code changed): Music/Video/Combined switcher already exists (Header.tsx:347 .studio-switch). Remaining cp1 work is only the shared axis: Arrangement (Arrangement.tsx:123-210) owns pps/scrollPx state and TimelineView owns its own, so lift pps+scrollLeft into controlled props on both (optional, default = current local state) and drive them from a shared state in the App.tsx combined branch (~line 2027); then bar|beat counter fit and cp3 screenshots.
Done: harness shot planning/app/checks/ux-combined-shot.mjs (build first!) -> reports/fidelity/combined-app.png; pane height request 440 px (CombinedMusicLanes onWantHeight). Report planning/reports/UX-fidelity-combined.md written.
Done: toolbar slimmed in Combined (CSS hides only the "Tracks" title and "Height" label; all controls kept). typecheck ok; combinedAxis+uiReachability 5 pass.
Done: Light/HC/1366/2560/150% shots via planning/app/checks/ux-combined-scales.mjs (5 PASS) in reports/fidelity/combined-*.png.
Done: 3440x1440 shot (6 PASS); report finalized, Result: done. Audio-clip fixture and board-only content are queued tasks 3444e2-e6.
Next action: none (task done; manager signs off in reports/fidelity/SIGNOFF.md).
Failing: none (typecheck ok; full npm test 2865 tests, 0 fail; build ok).
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-fidelity-combined
Release: 1.6.8
Lane: A
Size: large
Depends: none
Owns: src/renderer (Combined Studio layout)
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format (visual work; UI prefs only)

## Goal
Make Combined Studio match Combined.png for the features that exist: Music/Video/Combined switcher, counter (bar|beat, timecode, tempo/key), media pool, preview, inspector, song section ruler, video tracks with filmstrips above music tracks with waveforms, playhead, stem mixer drawer. Features not built yet (energy curve, suggested cuts, multicam, pulse lane, karaoke timing, coverage) stay hidden until their 1.6.12 tasks.

Visual target: planning/designs/concept/ (see README there; PNG + .dc.html source). Owner 2026-11-07 17:59 PT: the UI must look like the approved mockups. The manager compared the qa:ui screenshots to the mockups at 18:05 PT and the gap is large (plain Home list, empty-looking Music/Combined, old Video wizard layout). Rule: match the look exactly with the shared component library, tokens and registries; never fake data - a lane or control whose feature is not built yet is simply not shown; never remove a feature (reachability test must pass).

## Checkpoints
1. Layout regions and timeline per mockup.
2. Empty state uses shared EmptyState with the next step.
3. Side-by-side: harness screenshot of the real app (populated fixture, 1440x900 or the board size, Mirage theme) next to the concept PNG in the report, with a list of every visible difference and its fix or reason. Typecheck, targeted tests, reachability test, then full npm test + build before the final commit. Report planning/reports/UX-fidelity-combined.md, Status: done.

Version (owner 18:17 PT): Music/Video/Combined targets are VERSION 2 (Main.png, VideoEditor.png, Combined.png). The *V3.png boards add only the shared top bar + status strip (3444a2); see designs/concept/README.md.

Board index: planning/designs/concept/INDEX.md (which board is the target for each screen).

Fidelity gate (manager 19:58 PT): follow planning/roadmap/FIDELITY-GATE.md - checklist for this screen, side-by-side PNG in planning/reports/fidelity/, every item PASS or MISSING only with "backing feature not built yet - task <id>"; manager signs off in reports/fidelity/SIGNOFF.md; up to 6 extra slices.

Menu row (owner 20:01 PT): keep the File/Edit/View/Media/Tools/Window/Help row on this screen as a slim 28 px row above the top bar per designs/concept/HomeMenuV1.png.

Gate additions (manager 20:20 PT, FIDELITY-GATE "Themes, sizes and dialogs"): evidence must include Light + High-contrast screenshots and 1366x768 / 2560x1440 / 3440x1440 / 150% shots; any dialog touched must match designs/concept/DialogsV1.png.

## Gate note (manager 20:30 PT)
Also must pass the Typography and Timeline elements sections of planning/roadmap/FIDELITY-GATE.md: use the bundled fonts from 3444b53 and the shared Playhead/ruler/marker components from 3444b54 (TimelineElementsV1.png). Do not draw a separate playhead.
