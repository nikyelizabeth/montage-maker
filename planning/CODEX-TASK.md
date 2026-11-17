## STATE (updated 2026-11-17 by claude-opus)
Last commit: R14xa-record-on-signal-native final commit (this one)
Done: cp1-4 all done (RecEngine record-on-signal window + pre-roll, native record-safe refusal, recTrack IPC fields, help note); full npm test 5758/5748/0 fail/10 skip, test:native 128/126/0/2, typecheck clean
Next action: none (task done); renderer wiring is queue-b/R14xab-record-on-signal-renderer-wiring.md
Failing: none
Files in progress (uncommitted): none

Status: done
Model: opus
Agents: claude-opus
Id: R14xa-record-on-signal-native
Release: 1.6.14
Lane: A
Size: medium
Depends: R14x-sample-pencil-and-record-safe
Owns: native/audio-service/, src/main/ (record IPC only), test/native/, docs/help/music/record-safe.md (native behaviour note only)
Must-not-touch: src/renderer/, package-lock.json
Tests: npm run test:native (affected target), targeted record tests
Patent: none known

## Goal
Honour track `recordOnSignal` from the music model in the native recorder: when enabled and the track is armed, do not keep audio until the input crosses `thresholdDb`, then keep from `triggerAt âˆ’ preRollSamples` (floored at 0). Match `findSignalTrigger` in `src/shared/music/recordSafe.ts`. Protected takes stay encrypted. One undo on the TS side is already done; this is the RT-safe capture window only.

## Checkpoints
1. RecEngine (or equivalent) reads per-track record-on-signal settings without waiting on IPC/disk on the audio thread (pre-copied settings at arm/start). Done when: settings are snapshotted off the RT thread; RT path only compares peak to a linear threshold and updates keep-from.
2. Pre-roll buffer keeps the attack; frames before keep-from are discarded. Done when: native test proves a tone that starts after silence is fully kept including pre-roll samples.
3. Record-safe remains a control-plane refuse to arm (already in Arrangement); native may also refuse arm if settings say safe. Done when: documented + tested.
4. Update help note that the audio service honours the window. Done when: help sentence accurate; targeted native tests pass.

## Manager decisions
- Prefer safest: if settings missing/invalid, behave as ordinary armed record (no silent drop of takes).
