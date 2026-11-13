# Task

Status: proposed
Model: sonnet
Id: CE-waveform-meters
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-audit-design
Owns: src/renderer/src/components (TimelineView.tsx, waveform drawing, lane header meter), src/renderer/src/store, test/, docs/help
Must-not-touch: native/, protected-media paths (peaks stay encrypted/per profile)
Tests: npm run typecheck; waveform-zoom pure tests; one in-app check; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
(1) Vertical waveform zoom on clips (Alt+scroll on a clip or a zoom control), display-only, never changes gain. (2) Per-lane audio meters in the video timeline header (peak/RMS with hold; computed from the same decoded/peak data the player already uses; video-only projects do not start the audio service).

## Checkpoints
1. Audit existing waveform/peak source and any meter code in the Video studio. Done when data path and protected-media handling are noted.
2. Implement zoom (persisted per project view state, not clip data) and meters (throttled, no per-frame allocations). Done when keyboard access, reduced-motion, all themes, 150% are verified by screenshot.
3. Help page, inventory entry.
