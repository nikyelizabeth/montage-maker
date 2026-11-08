# Task

Status: blocked
Model: haiku
Id: DAW-B7d-ui-transport

## Goal
B7 part d: renderer import of audio onto tracks, waveform canvas from the peak cache, transport UI (play/stop/locate/loop) driven by service transportState events, behind the musicStudio flag; the in-app checks and screenshots from the original B7 acceptance; renderer-busy test (playback keeps going while the UI is busy). If a step needs native/protocol changes beyond B7a-c, write a follow-up task instead of doing it. Full original B7 scope and acceptance: planning/roadmap/tasks/DAW-B7-original.md (read it; this task covers only the part named here, the rest is in the sibling B7 tasks). planning/TASK.md and this queue are the authority for what to do next; docs/HANDOFF.md "Exact next step" is stale (still 1.6.2) - update it in your commit to point at the 1.6.5 queue. The DAW-B0 ADR is docs/spec/2026-11-04-daw-engine-adr.md; edit ops/snap are in the B4/B5/B6 commits (git log). Protocol v2 from ARCH-1 (d92e4dc) is the base: extend it, keep version negotiation. Commit your work on develop when done (message "DAW 1.6.5: <Id> ..."), run the relevant tests before committing, write the report, and report partial honestly.
