# Task

Status: queued
Model: sonnet
Id: MX2-monitoring-cue-mixes-talkback

## Goal
MX-2 from planning/roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt (release 1.6.11): direct/low-latency input monitoring (auto/manual, latency shown), cue (headphone) mixes built from pre/post-fader sends to chosen outputs, and talkback (mic to cue mixes, momentary/latch, auto-dim of the main mix).
## Rules
Real-time safe (no allocation/locks on the audio thread). Monitoring is off until the user chooses it; warn when input and output share a device; never create a feedback loop by default. Works with plugin latency/PDC from DAW-E6. Video-only projects never start the audio service. Tests: deterministic routing tests in the native suite, latency reporting tests, in-app check of monitoring on/off and a cue mix.
Commit rule: when done, commit on develop ("1.6.11 mixer: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.
