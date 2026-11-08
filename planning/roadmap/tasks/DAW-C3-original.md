# Task

Status: blocked
Model: sonnet
Id: DAW-C3
Release: 1.6.6 DAW recording, audio editing, mixer

Reason for sonnet: native real-time code; sample-accurate boundaries; recording-loss risk.

## Goal
Punch-in/out and loop recording in the native audio service with sample-accurate boundaries, overdub, and the protocol v2 position reports.

## Scope
- Punch in/out range (from the DAW-B4 timebase: samples and bars/beats/ticks, converted through `timebase.ts`).
- Loop recording creating one take per cycle (takes are stored; comping is DAW-C4).
- Overdub on existing clips without destroying earlier audio.
- Pre-roll and count-in from the tempo map.

## Acceptance (copied from ADDENDUM-DAW-v2 section 2B)
- "Multitrack simultaneous recording, overdubbing, punch-in/out, loop recording, takes, playlists, comping, automatic take lanes, auto-crossfades, sample-accurate punch boundaries"
- Takes, playlists and comping are data in DAW-C4; this task produces the takes.

## Tests
- Deterministic fixtures: punch at known sample positions; the recorded region starts and ends at the expected sample (exact equality, not tolerance).
- Loop recording: N cycles produce N takes with matching boundaries under a fixed tempo map.
- Tempo change inside a loop: boundaries follow the musical position, verified by the timebase fixture.

## In-app checks
- Punch range visible on the arrangement ruler; screenshot at 1920x1080. Otherwise none.

## Risks / security
- Punch boundaries must not drop the first or last sample at any block size (test two block sizes).
- Recorded takes are written through the DAW-C5 capture path; this task must not write takes to a plain temp location.

## Rules
- Commit rule: commit on `develop` as `1.6.6 DAW recording: DAW-C3 ...` after the relevant tests pass. Never leave finished work uncommitted.
- Checks: `npm run typecheck` and the touched test files only; full suite in 3398 prep.
- Depends on DAW-C2 and DAW-B4 (timebases). If absent, stop and report.
- One simple shell command per call; Write/Edit for files.
