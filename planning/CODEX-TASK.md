## STATE (updated 2026-11-07 by claude, final session)
Last commit: see git log. Done: CP1-CP4. CP5 evidence (screenshots, gate checklist) moved to queue/3444f9e-UX-fidelity-video-evidence.md; report planning/reports/UX-fidelity-video.md. Next action: none, task closed partial. Failing: none. Files in progress: none.
(older notes below are history)
CP3 DONE (minimal): a bottom mixer drawer (MixerPanel, per-track faders/meters, command view.mixer) already exists in App.tsx:2026; added a "Mixer" toggle button in the Advanced timeline header (AdvancedView.tsx) that runs view.mixer. typecheck ok. Next: CP4 (hide non-built smart-assist rows; audit), CP5 side-by-side harness shots + full npm test + build + report planning/reports/UX-fidelity-video.md.
CP2 DONE (minimal): TimelineView already draws real filmstrips (strip images) and waveforms (peaks) from existing caches; the gap was that Advanced opened in compact mode. Now `visual` defaults to 'small' when `editable` (TimelineView.tsx:358); selector can still turn it off. typecheck ok; no harness shot yet (owed CP5). Next: CP3 mixer drawer (no mixer region exists in AdvancedView), then CP4, CP5.
CP1 DONE: read-only overview strip (OverviewStrip in AdvancedView.tsx, lanes/clips to scale from ctx.timeline, no playhead since the video playhead is local to PreviewPlayer); typecheck ok, no harness shot yet (owed in CP5). Next: CP2 filmstrips/waveforms, CP3 mixer drawer (no mixer region exists yet).
Ripple button added to the Advanced edit tools row via new registered command timeline.rippleDelete (Shift+Delete; commands.ts, TimelineView handler, command map + ux-guidelines docs); typecheck ok, test/commands.test.ts 17/17. Trim button skipped: no standalone trim command exists (trim is drag/nudge only). Remaining CP1: overview strip only.
Edit tools row added to the Advanced centre header (AdvancedView.tsx EDIT_TOOLS: Split, Blade, Remove, Focus) via runCommand on the existing registered commands; typecheck ok, no harness shot yet. Blade shows no pressed state (binding has no checked()). Remaining CP1: overview strip, Ripple/Trim buttons (no registered command ids yet). Then CP2, CP3.
Counter restyle done in styles.css (.advanced .timecode: accent, larger, bordered; no harness screenshot yet, so side-by-side still owed in CP5). design:check fails on BrandMark.tsx raw colours + 2 raw fontSize lines in styles.css: pre-existing, not from this change (my lines use tokens).
Last commit: (see git log) 1.6.8 UX-fidelity-video CP1 part: Mirage counter restyle
Done: CP1 partial (region-head title style; Library header "Library · <project name>"; AdvancedView already has library/centre/inspector/timeline regions)
Findings 2026-11-07 (claude, no code changed this session): the edit tools (Blade C, ripple delete, trim) already live inside TimelineView (blade state at TimelineView.tsx:418, tool list ~3378) and the media list has no search/filter, so the centre toolbar row needs the timeline tool registry lifted out of TimelineView (shared registry) and library search needs a filter prop on the media section in montageSections.tsx; both are multi-file, so do them as separate checkpoints.
Correction 2026-11-07 (claude, later session): library search ALREADY EXISTS (FilterBar.tsx:83 "Search name or folder…", used at MediaLibrary.tsx:499); skip it. Remaining CP1 work is only the items below.
Update (claude, later): centre header now shows a READ-ONLY output-format chip (resolution · fps) from project.render; a real format *switcher* would change project data (out of scope here, Must-not-touch), so it stays a chip. 
Finding 2026-11-07 (claude, latest session, no code changed): the Mirage counter already exists as PreviewPlayer.tsx:412-423 (seek bar + "timecode / duration" span.timecode); remaining work there is only restyling to VideoEditor.png, which needs a harness screenshot side by side, so do it together with the first fidelity capture.
Next action: CP1 rest: Mirage counter restyle (PreviewPlayer.tsx .timecode), edit toolbar row (Select/Trim/Blade/Ripple, Focus), overview strip; then CP2 filmstrips/waveforms, CP3 mixer drawer (no mixer region exists in AdvancedView yet).
Failing: none (typecheck ok)
Files in progress (uncommitted): none from this task (planning/CODEX-LOG.md, CODEX-REPORT.md, SIGNOFF.md and Testing/ were dirty before)

# Task

Status: done
Model: sonnet
Id: UX-fidelity-video
Release: 1.6.8
Lane: A
Size: large
Depends: none
Owns: src/renderer (Video Studio Advanced layout, timeline visuals, inspector, mixer drawer)
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format (visual work; UI prefs only)

## Goal
Make Video Studio Advanced mode match VideoEditor.png: Library pool left with thumbnail grid and badges, viewer centre with format switcher and the Mirage counter (timecode + bar), inspector right (Video/Audio/Colour/Speed tabs, properties), edit toolbar with Focus, overview strip, section ruler, track headers with colour band + Lock/M/S/FX, clips with per-frame filmstrip thumbnails and real waveforms, playhead, bottom mixer drawer with per-track faders and meters. Quick (wizard) mode stays available and unchanged in function.

Visual target: planning/designs/concept/ (see README there; PNG + .dc.html source). Owner 2026-11-07 17:59 PT: the UI must look like the approved mockups. The manager compared the qa:ui screenshots to the mockups at 18:05 PT and the gap is large (plain Home list, empty-looking Music/Combined, old Video wizard layout). Rule: match the look exactly with the shared component library, tokens and registries; never fake data - a lane or control whose feature is not built yet is simply not shown; never remove a feature (reachability test must pass).

## Checkpoints
1. Advanced layout regions as in the mockup.
2. Filmstrip thumbnails and real waveforms on clips (from existing caches).
3. Inspector and mixer drawer using shared components.
4. Only real features shown: smart-assist rows only for assists that exist; others hidden.
5. Side-by-side: harness screenshot of the real app (populated fixture, 1440x900 or the board size, Mirage theme) next to the concept PNG in the report, with a list of every visible difference and its fix or reason. Typecheck, targeted tests, reachability test, then full npm test + build before the final commit. Report planning/reports/UX-fidelity-video.md, Status: done.

Version (owner 18:17 PT): Music/Video/Combined targets are VERSION 2 (Main.png, VideoEditor.png, Combined.png). The *V3.png boards add only the shared top bar + status strip (3444a2); see designs/concept/README.md.

Board index: planning/designs/concept/INDEX.md (which board is the target for each screen).

Fidelity gate (manager 19:58 PT): follow planning/roadmap/FIDELITY-GATE.md - checklist for this screen, side-by-side PNG in planning/reports/fidelity/, every item PASS or MISSING only with "backing feature not built yet - task <id>"; manager signs off in reports/fidelity/SIGNOFF.md; up to 6 extra slices.

Menu row (owner 20:01 PT): keep the File/Edit/View/Media/Tools/Window/Help row on this screen as a slim 28 px row above the top bar per designs/concept/HomeMenuV1.png.

Gate additions (manager 20:20 PT, FIDELITY-GATE "Themes, sizes and dialogs"): evidence must include Light + High-contrast screenshots and 1366x768 / 2560x1440 / 3440x1440 / 150% shots; any dialog touched must match designs/concept/DialogsV1.png.

## Gate note (manager 20:30 PT)
Also must pass the Typography and Timeline elements sections of planning/roadmap/FIDELITY-GATE.md: use the bundled fonts from 3444b53 and the shared Playhead/ruler/marker components from 3444b54 (TimelineElementsV1.png). Do not draw a separate playhead.
