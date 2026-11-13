## STATE (updated 2026-11-12 by Claude)
Last commit: (this checkpoint) 1.6.11 mixer: MX2 cp1 MonitorMix core
Done: cp1 native MonitorMix.h (modes Off/Auto/Manual, main bus, 4 cue mixes with pre/post/pan/mute sends, talkback momentary/latch + auto-dim, hearing limiter, latency + warnings) + mm-monitor-mix-test (test/monitorMix.test.ts passes)
Next action: cp2 wire MonitorMix into Main.cpp device callback + protocol commands (monitor/cue/talkback set, status with latency); then cp3 TS/UI (mixer monitor section, solo AFL/PFL, monitor section) and in-app check; ME-5 two-device drift = split to 3586c.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: MX2-monitoring-cue-mixes-talkback

## Goal
MX-2 from planning/roadmap/ADDENDUM-AUDIO-MIXER-2026-11-06.txt (release 1.6.11): direct/low-latency input monitoring (auto/manual, latency shown), cue (headphone) mixes built from pre/post-fader sends to chosen outputs, and talkback (mic to cue mixes, momentary/latch, auto-dim of the main mix).
## Rules
Real-time safe (no allocation/locks on the audio thread). Monitoring is off until the user chooses it; warn when input and output share a device; never create a feedback loop by default. Works with plugin latency/PDC from DAW-E6. Video-only projects never start the audio service. Tests: deterministic routing tests in the native suite, latency reporting tests, in-app check of monitoring on/off and a cue mix.
Commit rule: when done, commit on develop ("1.6.11 mixer: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted.

ADDENDUM-MIXER-UX-2026-11-07 (owner 01:39 PT): also deliver solo modes (solo-in-place, AFL/PFL to cue/monitor bus, solo-safe, exclusive solo, momentary/latch) and a monitor section (main/alt speaker sets with trim, dim, mono check, mute, source select, reference-level mark). Add checkpoints with tests; split into 3586b if it exceeds ~3 hours.

ADDENDUM-MIXER-UX-2026-11-07 polish (owner 01:41 PT): per-send pan + follow main pan, pre/post per send, send mute, feedback-loop warning for sends/sidechains/routes (if sends live in another 1.6.11 task, put these there).

ADDENDUM-MIX-ENGINE-2026-11-07 ME-3 (owner 01:44 PT): optional hearing-protection safety limiter on headphone/monitor outputs and feedback detection when a monitored mic feeds speakers.

ADDENDUM-MIX-ENGINE-2026-11-07 ME-5 (owner 01:46 PT): two audio devices at once with clock-drift correction (adaptive resampling on the secondary device, master-clock choice, drift shown); tests with simulated drifting clocks. Split into its own task 3586c if needed.
