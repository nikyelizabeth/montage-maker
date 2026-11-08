## STATE (updated 2026-11-08 by Claude)
Last commit: (this commit) 1.6.8 UX: bottom editor tabs, piano keys, track-colour notes, context line
Done: cp1 tab labels (MIDI Editor / Drum Rack / Clip / Song; Clip Effects + Sampler tabs do not exist as tabs, not faked), cp2 context line beside tabs, cp3 piano keys column + black-key rows, cp4 track-colour notes
Next action: harness shot at 1440x900, recompose planning/reports/fidelity/music.png, tick region in FIDELITY-GATE.md, full npm test, build; toolbar-to-menu tidy of the piano toolbar if shot still fails
Failing: none (typecheck ok; pianoRoll, lowerPanel, uiReachability 14 pass)
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-music-bottom-editor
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
Bottom editor as Main.png: tab bar (MIDI Editor / Clip Effects / Sampler / Song â€” only existing), right side "<track> Â· <clip> Â· scale lock <key>"; MIDI editor = piano keys left, note grid with track-colour notes, velocity lane below (from music-b cp4). Shows the selected clip.

## Finish
Harness shot at 1440x900, recompose planning/reports/fidelity/music.png (app left, board right), tick the region in planning/roadmap/FIDELITY-GATE.md, typecheck, full npm test, build.
