# Decision: visual design standard (owner, 2026-11-07 03:40 PT)

The concept mockup https://claude.ai/artifact/CKwLk6KHePbf2AT7Nz6ULG (Music Studio + Video Studio artboards) is APPROVED as the design standard for the whole application ("absolutely perfect"). Do not redesign the visual language again; polish controls, interactions and workspace behaviour to match it.

Applies to: 3435f DAW-UI-polish, 3435g UX-shared-timeline-visuals (both 1.6.8 since 03:46 PT), and every later studio (Live, Capture, Image, Documents, Sheets, Stage, Lighting, DJ) via the shared primitives/tokens and the visual identity note.

Refinements requested (from an external design review the owner shared), now part of the tasks:
1. Video Studio: user-adjustable preview-to-timeline split (drag divider + presets, e.g. "tall timeline" for many layers), remembered per project. -> 3463
2. Track <-> mixer correspondence: every arrangement track (incl. buses like Drum Bus) appears in the mixer; when the docked mixer is scrolled or filtered, show it clearly (scroll indicators, "n hidden" badge, filter chip); selecting a track highlights its strip and vice versa. -> 3444
3. Waveforms: real, source-accurate waveforms with visible transients (from the analysis/peaks cache), never placeholder patterns; zoom-dependent detail. -> 3444 / 3463
4. Piano roll: expandable to a large area (maximise the lower panel / Edit view / pop-out in 1.6.9) for detailed MIDI work. -> 3444
5. Mixer readability: EQ/dynamics/sends/plugin labels stay comfortable at 125-150% display scaling (minimum sizes per tokens; strips widen or labels truncate with tooltips). -> 3444
6. Shared timeline architecture: Video shows frames/timecode, Music shows bars/beats, one synchronized transport/timebase; tempo changes, frame rates, clip moves, automation and export must stay consistent (existing timebase.ts / timing-model contract; parity tests). -> 3463 and later Combined work.

Owner 2026-11-07 03:42 PT: applies EVERYWHERE (login, Home, Browser, Media Player, Library, Documents, Settings, dialogs...), all themes must work (Mirage default, Studio Dark, Hardware, Light, System, High-contrast; accents kept). Task 3435h UX-app-wide-design-standard (moved into 1.6.8 at 03:46 PT, after 3435g).
Owner 2026-11-07 03:44 PT: add a Gray theme to the set.
Owner 2026-11-07 03:44 PT: add a Pink theme (pink-forward, plum/rose surfaces).
Owner 2026-11-07 04:12 PT: the redesign includes efficient buttons and layouts (fewer clicks, grouped toolbars, context actions, workspace presets), especially in Video Studio -> 3435g2 UX-video-efficiency (1.6.8), rolled out app-wide in 3435h.
- Logo FINAL (owner 04:30 PT): A1 Sharp Peaks mark + MONTAGE MIRAGE capitals wordmark, gradient MIRAGE; A4 tile app icon. Home/Login mockups updated.
Owner 2026-11-07 04:35 PT: the Home page concept (cards, colours, images, search, What's new, Library, Templates, live clock, jobs running, Continue banner, greeting) is the pattern for all hub screens; login page approved.
Owner 2026-11-07 04:42 PT: everything follows the standard - every hub page, every prompt/dialog window, splash/intro, installer; first-run onboarding cleaned up and ending in the Hub -> 3435h2 UX-first-run-and-installer (1.6.8).
Owner 2026-11-07 04:46 PT: design review adopted -> DESIGN-REFINEMENTS-2026-11-07.md (homepage, component library, responsive 1366x768..3440x1440, microinteractions, logo optical sizes, customizable homepage).
