## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (CP1 track headers)
Done: CP1 (label column default 150 px, sub-label, M/S from existing panel mute/solo; Lock and FX MISSING: panels have no lock/FX flag; harness screenshot not yet taken)
Next action: CP2 filmstrip/waveform heights (video ~34 px, audio ~28 px), then CP3 section ruler.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-video-timeline-tracks
Release: 1.6.8
Lane: A
Size: large
Depends: UX-video-timeline-and-counter
Owns: Video Studio Advanced timeline presentation (src/renderer/src/components/TimelineView.tsx, OverviewStrip.tsx, AdvancedView.tsx, ui/ timeline pieces, their CSS)
Must-not-touch: native/, export pipeline, project format, Quick (wizard) mode behaviour

## Why
Remainder of UX-video-timeline-and-counter (see FIDELITY-GATE Video checklist, "Timeline + counter region"). Target: planning/designs/concept/VideoEditor.png + VideoEditorV3.png.

## Checkpoints (each: commit, typecheck, relevant tests)
1. Track headers 150 px: colour band, name, sub-label, Lock/M/S/FX using existing per-row state only. Done when: harness screenshot shows headers; uiReachability passes.
2. Video clips with filmstrip thumbnails and audio clips with real waveforms at default zoom; heights video ~34 px, audio ~28 px. Done when: screenshot shows them.
3. Section ruler (Intro/Road/Coast from markers/sections when present) above the time ruler. Done when: unit test for section derivation + screenshot.
4. Shared Playhead flag/glow in the canvas; Select/Trim tool modes only if the mode exists (else MISSING). Done when: screenshot.
5. Re-run video fidelity harness, recompose reports/fidelity/video-advanced.png, tick the Video checklist, full npm test + build.

## Manager decisions
- BAR|BEAT|TICK stays hidden: video projects have no tempo (no fake data). Counter and Height S/M/L already shipped (commit 4bbc90ec).
- Tracks CC/V2/V1/TX/A1-A3 labels are shown only where the data model has such lanes; otherwise keep panel rows and name them honestly.
