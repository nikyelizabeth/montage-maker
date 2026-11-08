## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-music-transport-row cp1)
Done: transport row rebuilt (IconButtons, pink play, red record, loop toggle, counter, time, START/END/LENGTH, tempo, More popover with loop in/out + fold, 22px meter line); typecheck ok, uiReachability 4 pass
Next action: harness shot 1440x900 + recompose planning/reports/fidelity/music.png, tick FIDELITY-GATE region, full npm test + build
Failing: none known (qa:ui not run: 90 min limit, stopped)
Files in progress (uncommitted): none after commit

# Task

Status: ready
Model: sonnet
Id: UX-music-transport-row
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444d2-UX-music-shell-bar
Owns: Music Studio components (TransportBar, Arrangement, Mixer, MusicWorkspace, piano roll) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-07 23:53 PT. Music: planning/reports/fidelity/music.png (app left, Main.png right) â€” FAIL on every region (old two-row toolbar, small transport, empty-looking arrangement with tiny headers, old mixer). Supersedes the remaining checkpoints of UX-fidelity-music-c/d/e; this task owns ONE region.
Rules: tokens + shared components only (reuse what Video already built: studio bar, panels, OverviewStrip, Playhead, Meter/Fader, Mirage counter); never remove a feature (uiReachability must pass); no fake data (control without a backing feature is hidden, MISSING + task id). Work through ALL checkpoints in this session â€” a large rework is expected and approved; stop early only for a real blocker. If a follow-up is unavoidable, name it <this prefix>a so it runs right after this task. `git add -f` planning files you change.

## Goal
Transport row as Main.png: transport buttons (to start, stop, play pink, record red, loop), the Mirage counter BARS|BEATS 043 | 3 | 346 + TIME 01:40.211 (Share Tech Mono ~30 px, studio accent), START/END/LENGTH mini block, 120.00 BPM Â· 4/4 Â· key, edit-mode chips (Grid/Slip/Shuffle) and Smart tool on the right; second line: master spectrum mini meter, LUFS short/integrated/TP readouts (only if loudness metering exists, else MISSING). Loop in/out/off and "fold to scale" move into the loop button menu / More. One row 56 px + a 22 px meter line.

## Finish
Harness shot at 1440x900, recompose planning/reports/fidelity/music.png (app left, board right), tick the region in planning/roadmap/FIDELITY-GATE.md, typecheck, full npm test, build.
