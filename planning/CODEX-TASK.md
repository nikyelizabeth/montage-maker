## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-music-mixer-dock)
Done: mixer dock strips (44 px, reordered, menu, name chip), music.png recomposed, gate ticked
Next action: follow-up UX-music-mixer-dock-a (Master strip visible in docked column)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-mixer-dock
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444d4-UX-music-layout-proportions
Owns: Music Studio components (TransportBar, Arrangement, Mixer, MusicWorkspace, piano roll) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-07 23:53 PT. Music: planning/reports/fidelity/music.png (app left, Main.png right) â€” FAIL on every region (old two-row toolbar, small transport, empty-looking arrangement with tiny headers, old mixer). Supersedes the remaining checkpoints of UX-fidelity-music-c/d/e; this task owns ONE region.
Rules: tokens + shared components only (reuse what Video already built: studio bar, panels, OverviewStrip, Playhead, Meter/Fader, Mirage counter); never remove a feature (uiReachability must pass); no fake data (control without a backing feature is hidden, MISSING + task id). Work through ALL checkpoints in this session â€” a large rework is expected and approved; stop early only for a real blocker. If a follow-up is unavoidable, name it <this prefix>a so it runs right after this task. `git add -f` planning files you change.

## Goal
Mixer dock as Main.png: one vertical strip per track + Master: input label, insert rows (Effects/EQ/Dyn/Sends from stripSummary), pan, vertical fader + stereo meter (shared Fader/Meter), dB value, M/S, coloured name chip at the bottom. Strip width ~44 px, scrolls horizontally. "Details/Style/Note/Hide/Pin" controls move into a strip context menu (still reachable).

## Finish
Harness shot at 1440x900, recompose planning/reports/fidelity/music.png (app left, board right), tick the region in planning/roadmap/FIDELITY-GATE.md, typecheck, full npm test, build.
