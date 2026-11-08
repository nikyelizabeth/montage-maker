## STATE (updated 2026-11-07 by claude)
Last commit: (this commit) 1.6.8 UX: Music transport Mirage counter
Done: cp1 partial (BARS|BEATS + TIME + BPM counters in TransportBar; meter bridge/loudness readout/overview strip NOT done)
Next action: cp1 remainder (loudness readout + overview strip from real data only), then cp2 arrangement visuals in Arrangement.tsx/ArrangementLanes.tsx
Failing: none (typecheck ok; typographyScale+uiReachability 7/7)
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-fidelity-music
Release: 1.6.8
Lane: A
Size: large
Depends: none
Owns: src/renderer (Music Studio arrangement, transport, mixer visuals)
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format (visual work; UI prefs only)

## Goal
Make Music Studio match Main.png with the populated fixture: transport row with Mirage counter (bars|beats, time, start/end/length, BPM/key), meter bridge and loudness readout, overview strip, section ruler, colour-banded track headers (record, M, S, FX, dB, meter), clips tinted by track colour with real waveforms, take lanes and automation lane under Vox, docked mixer with labelled rows (Input, Effects, EQ, Dyn, Sends, Pan, Out) and tall meters/faders, lower panel tabs with the piano roll and velocity lane. Chord/lyrics/linked-video lanes only if those features exist (otherwise hidden).

Visual target: planning/designs/concept/ (see README there; PNG + .dc.html source). Owner 2026-11-07 17:59 PT: the UI must look like the approved mockups. The manager compared the qa:ui screenshots to the mockups at 18:05 PT and the gap is large (plain Home list, empty-looking Music/Combined, old Video wizard layout). Rule: match the look exactly with the shared component library, tokens and registries; never fake data - a lane or control whose feature is not built yet is simply not shown; never remove a feature (reachability test must pass).

## Checkpoints
1. Transport + counter + meter bridge.
2. Arrangement visuals (headers, clips, waveforms, takes, automation).
3. Docked mixer labelled rows.
4. Lower panel piano roll look.
5. Side-by-side: harness screenshot of the real app (populated fixture, 1440x900 or the board size, Mirage theme) next to the concept PNG in the report, with a list of every visible difference and its fix or reason. Typecheck, targeted tests, reachability test, then full npm test + build before the final commit. Report planning/reports/UX-fidelity-music.md, Status: done.

Version (owner 18:17 PT): Music/Video/Combined targets are VERSION 2 (Main.png, VideoEditor.png, Combined.png). The *V3.png boards add only the shared top bar + status strip (3444a2); see designs/concept/README.md.

Board index: planning/designs/concept/INDEX.md (which board is the target for each screen).

Fidelity gate (manager 19:58 PT): follow planning/roadmap/FIDELITY-GATE.md - checklist for this screen, side-by-side PNG in planning/reports/fidelity/, every item PASS or MISSING only with "backing feature not built yet - task <id>"; manager signs off in reports/fidelity/SIGNOFF.md; up to 6 extra slices.

Menu row (owner 20:01 PT): keep the File/Edit/View/Media/Tools/Window/Help row on this screen as a slim 28 px row above the top bar per designs/concept/HomeMenuV1.png.

Gate additions (manager 20:20 PT, FIDELITY-GATE "Themes, sizes and dialogs"): evidence must include Light + High-contrast screenshots and 1366x768 / 2560x1440 / 3440x1440 / 150% shots; any dialog touched must match designs/concept/DialogsV1.png.

## Gate note (manager 20:30 PT)
Also must pass the Typography and Timeline elements sections of planning/roadmap/FIDELITY-GATE.md: use the bundled fonts from 3444b53 and the shared Playhead/ruler/marker components from 3444b54 (TimelineElementsV1.png). Do not draw a separate playhead.
