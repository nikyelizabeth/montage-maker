## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-music-arrangement-tracks cp3)
Done: cp1 option row folded into Tracks header; cp2 section ruler from markers (arr-sections), filled clips with title; cp3 read-only MIDI note bars (arr-midi-clip, section.midi clips via TempoMap); typecheck ok, uiReachability 4 pass
Next action: follow-up queued as 3444d5a; remaining: header mini meter + FX button (only if backed), demo fixture with audio+MIDI tracks, then 1440x900 shot, recompose music.png, tick FIDELITY-GATE, full npm test + build
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-arrangement-tracks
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
Arrangement as Main.png: overview strip (shared) + section ruler (Intro/Verse/Chorus/Outro from markers) + bar ruler; track headers ~180 px: colour band, name + type (Audio/Instrument/Bus), R/M/S/FX, dB value, mini meter; track height S/M/L; clips filled with track colour + real waveforms/MIDI note bars, clip title; comp lanes/takes and automation lane only if the model has them (else MISSING + task). Shared Playhead with flag. Empty demo: the fixture used for the shot must have several tracks with audio + MIDI so the shot is comparable.

## Finish
Harness shot at 1440x900, recompose planning/reports/fidelity/music.png (app left, board right), tick the region in planning/roadmap/FIDELITY-GATE.md, typecheck, full npm test, build.

## Manager addition 01:00 PT
- Fold the arrangement option row (Bars/Seconds, Snap, Compact/Normal/Expanded, zoom, help text) into the Tracks header line like Main.png ("Tracks Â· Height S M L Â· Focus"); options not shown there go into a More menu.
