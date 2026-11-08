## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-music-layout-proportions)
Done: dock-right mixer, bottom status bar, tools disclosure, shot recomposed, gate ticked, full npm test 2863 pass 0 fail, build ok
Next action: manager review; remaining: counter digits 30 px, editor tab names, arrangement ~60% height
Failing: none
Files in progress (uncommitted): planning/CODEX-LOG.md (accidentally truncated by me; restore with git restore, then add the log line from planning/reports/UX-music-layout-proportions.md)

# Task

Status: done
Model: sonnet
Id: UX-music-layout-proportions
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444d3-UX-music-transport-row
Owns: Music Studio components (TransportBar, Arrangement, Mixer, MusicWorkspace, piano roll) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager fidelity review 2026-11-07 23:53 PT. Music: planning/reports/fidelity/music.png (app left, Main.png right) â€” FAIL on every region (old two-row toolbar, small transport, empty-looking arrangement with tiny headers, old mixer). Supersedes the remaining checkpoints of UX-fidelity-music-c/d/e; this task owns ONE region.
Rules: tokens + shared components only (reuse what Video already built: studio bar, panels, OverviewStrip, Playhead, Meter/Fader, Mirage counter); never remove a feature (uiReachability must pass); no fake data (control without a backing feature is hidden, MISSING + task id). Work through ALL checkpoints in this session â€” a large rework is expected and approved; stop early only for a real blocker. If a follow-up is unavoidable, name it <this prefix>a so it runs right after this task. `git add -f` planning files you change.

## Goal
Regions as Main.png at 1440x900: arrangement centre-left (~60% width, ~60% height), mixer docked RIGHT as vertical strips (~30% width, full height under the transport), bottom editor panel under the arrangement (~32% height) with tabs MIDI Editor / Clip Effects / Sampler / Song (only tabs whose feature exists). The current mixer at the bottom moves to the right dock (resizable, "docked right Â· drag to resize" label). Splitters persist.

## Finish
Harness shot at 1440x900, recompose planning/reports/fidelity/music.png (app left, board right), tick the region in planning/roadmap/FIDELITY-GATE.md, typecheck, full npm test, build.

## Manager additions 01:00 PT (from music.png 08:53Z)
- Remove the "Audio: ready, 48 kHz Â· 120 bpm Â· Output Â· Add audio... Â· Open device setup..." strip above the transport: status goes to the bottom status bar, Add audio/Device setup into menus (still reachable).
- Metronome, Tuner and latency/recording-info panels that sit next to the mixer move into a "Tools" side panel or popovers from the transport (metronome button, tuner button) â€” they are not in the Main.png layout.
- Counter digits ~30 px like the board (now ~24 px).
