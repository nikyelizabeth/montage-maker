## STATE (updated 2026-11-12 by Claude)
Last commit: (this commit) 1.6.11 control: DAW-G1 cp2 surface mapping layer
Done: cp1 (protocol.ts, 6/6); cp2 pure mapper src/shared/controlSurface/mapping.ts (SurfaceMapper: events -> setTrack/arm/select/transport actions, banks of 8, feedback bytes), test/controlSurfaceMapping.test.ts 7/7. NOT yet done for cp2: renderer/main wiring that applies SurfaceAction via the E8b dispatch (store/midiControl.ts) and sends feedback to MIDI out (needs cp3 device setup).
Next action: cp3 device setup (protocol + MIDI in/out per device, extenders, refuse conflict with MIDI-learn bindings, per-profile settings) and wire SurfaceMapper into the E8b dispatch; then cp4 help + report.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: DAW-G1
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E8b
Owns: src/main (control surface), src/shared, renderer settings UI, test/, docs/help
Must-not-touch: native/third_party

## Goal
G-1 in planning/roadmap/ADDENDUM-DAW-GAPS-2026-11-07.txt: Mackie Control (MCU) and HUI protocol support on top of DAW-E8 MIDI learn.

## Checkpoints
1. Protocol layer (own implementation): parse/emit MCU and HUI messages (faders incl. touch, V-pots, buttons, LEDs, transport, jog, banks of 8, meters/scribble strips where supported). Done when: unit tests with recorded message fixtures round-trip.
2. Mapping to Mirage: track volume/pan/mute/solo/arm/select, sends, transport, bank/channel shift, follows track order and selection; feedback (motor faders, LEDs) kept in sync with UI and automation. Done when: tests drive a virtual device and assert model + feedback.
3. Device setup UI: choose protocol + MIDI in/out per device, multiple devices (extenders), conflict with MIDI-learn mappings refused with a message; settings per profile. Done when: settings tests pass.
4. Help page + harness check with a virtual MIDI loopback if available (else unit-level only, labelled). Report planning/reports/DAW-G1.md, Status: done.


## Runner 2026-11-12T17:04:03: held Ã¢â‚¬â€ agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

## Manager 2026-11-12 17:15 PT
Depends satisfied once DAW-E8b is done (queued just before this). Checkpoint 1 (pure MCU/HUI protocol layer) has no E8 dependency: do it first regardless.


## Runner 2026-11-12T18:09:17: held â€” agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

## Manager 2026-11-12 18:33 PT (2nd re-queue)
Continue from STATE. Write 'Result: partial' (never 'waiting') unless a dependency is truly missing from develop; for G1 do checkpoint 1 (MCU/HUI protocol layer, no E8 dependency) now.
