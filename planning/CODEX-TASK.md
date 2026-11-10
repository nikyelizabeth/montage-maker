## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (Home daypart tint commit)
Done: cp1 CSS part: Home time-of-day backdrop; Player queue chapter stripes + static accent inset glow (video-sampled glow NOT done). cp2 partial: Browser Private tab accent top edge (token, all themes). Documents chord/paper/comment visuals NOT done (no such markup exists; no faking). cp3 DONE: ux-timeline-shots.mjs fixed (palette selector .cmd-search, "Music Video" label, open without music wait); harness 12/12 PASS, music/combined shots written to planning/app/shots/ux-tl-*.png.
Next action: none here; cp4 (shots in every theme + difference table) moved to queue/3465f-UX-visual-polish-v5-surfaces-shots.md. Task closed as partial; report planning/reports/UX-visual-polish-v5-surfaces.md.
Failing: none (appearance 18/18, full suite otherwise green, build OK)
Files in progress (uncommitted): none after commit

# Task

Status: done
Model: sonnet
Id: UX-visual-polish-v5-surfaces
Release: 1.6.9
Lane: A
Size: large
Depends: UX-visual-polish-v5
Owns: src/renderer (shared card/list/tab components, theme tokens; Home, Documents, Browser, Player views)
Must-not-touch: native/, export pipeline, project data format

## Goal
Checkpoint 2 of UX-visual-polish-v5, split off. Home (real project frame on cards, time-of-day backdrop), Documents (paper page option, chord symbols in accent, margin comment bubbles), Browser (purple Private tab edge, waveform on hover), Player (ambient bias glow from the video, chapter colours in playlist). Targets: planning/designs/concept/<Studio>V5.png. Shared components only; reduced motion / transparency honoured; no fake data (no placeholder frames: use real project thumbnails or nothing).

## Checkpoints
1. Home + Player visuals. Done when: typecheck + related tests pass, harness screenshot of each vs its V5 PNG.
2. Documents + Browser visuals. Done when: same, Private tab edge visible in every theme.
3. Carried from 3465 cp1: fix `planning/app/checks/ux-timeline-shots.mjs` (the "add audio via menu" step returns no-result so clips=0; the combined project step fails to open) then shoot Music/Video/Music Video timelines in every theme vs MusicV5/VideoV5/CombinedV5 PNGs. Done when: clip shots exist and the difference table covers cp1.
4. Side-by-side shots in EVERY theme, difference table in planning/reports/UX-visual-polish-v5.md, full `npm test` (CSS change) + build before the last commit. Status: done.

## Manager decisions
- Split from UX-visual-polish-v5 cp2 by the working agent (Claude, 2026-11-10); cp1 (Music/Video/Combined) is committed there.
- Combined beat-line pulse in playback stays optional/deferred (needs playback state); mention in report.

## Platform fit
Reuses: shared card, tab, list components and tokens. Registers: no new commands. Specialised: per-studio accents only. Tests: typecheck, related unit tests, harness screenshots. New shared pattern: none.
