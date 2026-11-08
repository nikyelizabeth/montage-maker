## STATE (updated 2026-11-08 by claude)
Last commit: see git log (1.6.8 UX: Music studio bar)
Done: music studio bar, harness shots, music.png, gate line, typecheck, full npm test 2863/2864 pass 0 fail, build
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-shell-bar
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: Music Studio components (TransportBar, Arrangement, Mixer, MusicWorkspace, piano roll) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-07 23:53 PT. Music: planning/reports/fidelity/music.png (app left, Main.png right) â€” FAIL on every region (old two-row toolbar, small transport, empty-looking arrangement with tiny headers, old mixer). Supersedes the remaining checkpoints of UX-fidelity-music-c/d/e; this task owns ONE region.
Rules: tokens + shared components only (reuse what Video already built: studio bar, panels, OverviewStrip, Playhead, Meter/Fader, Mirage counter); never remove a feature (uiReachability must pass); no fake data (control without a backing feature is hidden, MISSING + task id). Work through ALL checkpoints in this session â€” a large rework is expected and approved; stop early only for a real blocker. If a follow-up is unavoidable, name it <this prefix>a so it runs right after this task. `git add -f` planning files you change.

## Goal
Music uses the SAME studio bar as Video (from 3444c2): logo, Video/Music/Combined tabs (Music active), project title centred, page tabs Arrange / Mix / Edit on the right, theme chip; menu row above. Remove the old second row (Montage/Library/Convert/Jobs/Browser/Save/Import/Assistant) into menus/command palette/studio bar as Video did.

## Finish
Harness shot at 1440x900, recompose planning/reports/fidelity/music.png (app left, board right), tick the region in planning/roadmap/FIDELITY-GATE.md, typecheck, full npm test, build.
