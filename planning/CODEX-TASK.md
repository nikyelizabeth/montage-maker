## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (1.6.8 UX: Browser Private Browsing badge inside address bar)
Done: cp2 slice 1 (badge wording "Private Browsing", placed in the address bar per BrowserV3)
Next action: Browser Downloads/Captures/Bookmarks side-panel tabs and Save to Library button (needs backing features check), then Player studio layout (playlist, chapter scrubber); Documents (cp1) is BLOCKED: no Documents studio exists in src/renderer (backing feature not built yet).
Failing: none (typecheck ok, browserPrivate 18/18)
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-fidelity-docs-browser-player
Release: 1.6.8
Lane: A
Size: large
Depends: none
Owns: src/renderer (Documents, Browser and Player studio layouts)
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format (visual work; UI prefs only)

## Goal
Make the three other studios that already exist match their concept boards (owner 2026-11-07 18:05 PT: "make document and browser mock as well and live studio and any other apps as well that match the other mocks"):
- Documents.png: hub top bar, grouped formatting toolbar, outline + project-docs sidebar, dark page, comments / linked-media panel, status bar.
- Browser.png: tabs, toolbar with address bar, "Private Browsing" badge (always that wording), Save to Library, Downloads / Captures / Bookmarks side panel.
- Player.png: viewer, chapter-coloured waveform scrubber with A-B range, transport with Mirage timecode counter, A-B loop, speed, subtitles, volume, playlist with thumbnails, info panel.
Controls whose feature is not built yet (e.g. chords, lyrics timing, chapter colours) stay hidden until their task lands. Never fake data, never remove a feature.

Visual target: planning/designs/concept/ (see README there; PNG + .dc.html source). Use the shared component library, tokens and registries from 3435f2/f3.

## Checkpoints
1. Documents layout per mockup.
2. Browser layout per mockup.
3. Player layout per mockup.
4. Side-by-side: harness screenshot of each real studio (populated fixture, 1440x900, Mirage theme) next to its concept PNG in the report, with every visible difference and its fix or reason. Typecheck, targeted tests, reachability test, then full npm test + build before the final commit. Report planning/reports/UX-fidelity-docs-browser-player.md, Status: done.

Visual target update (owner 18:21 PT): use the studio VERSION 2 boards (planning/designs/concept/<Studio>V2.png) - see the README there.

Board index: planning/designs/concept/INDEX.md (which board is the target for each screen).

Fidelity gate (manager 19:58 PT): follow planning/roadmap/FIDELITY-GATE.md - checklist for this screen, side-by-side PNG in planning/reports/fidelity/, every item PASS or MISSING only with "backing feature not built yet - task <id>"; manager signs off in reports/fidelity/SIGNOFF.md; up to 6 extra slices.

Menu row (owner 20:01 PT): keep the File/Edit/View/Media/Tools/Window/Help row on this screen as a slim 28 px row above the top bar per designs/concept/HomeMenuV1.png.

Gate additions (manager 20:20 PT, FIDELITY-GATE "Themes, sizes and dialogs"): evidence must include Light + High-contrast screenshots and 1366x768 / 2560x1440 / 3440x1440 / 150% shots; any dialog touched must match designs/concept/DialogsV1.png.
