## STATE (updated 2026-11-12 by Claude)
Last commit: (this commit) 1.6.11 control: DAW-G1 cp3b control surface pump + IPC registration
Done: cp1 (protocol.ts, 6/6); cp2 pure mapper (7/7); cp3 devices.ts (4/4); cp3b src/main/controlSurfaceIpc.ts ControlSurfacePump + registerControlSurfaceIpc (get/add/remove/learnConflict), SurfaceMapper base offset, test/controlSurfacePump.test.ts 4/4, typecheck clean. NOT wired: main bootstrap registration, preload, renderer dispatch of SurfaceAction, settings dialog; feedback to hardware blocked (no native MIDI output send command).
Next action: register registerControlSurfaceIpc where registerMidiControlIpc is registered (dispatch via existing E8b renderer path), preload bridge, then the settings dialog + cp4 help page; final report DAW-G1.md.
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


## Runner 2026-11-12T18:37:22: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 23:08
Re-queued: DAW-E8b is done (report Result above). Run G1 now.
