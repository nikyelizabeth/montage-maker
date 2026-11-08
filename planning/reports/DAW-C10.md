Task: DAW-C10 · Result: partial

See planning/REPORT.md (same content at the time of writing).

Summary: commit 3b61b38. View windows may invoke only `audio:transport` (play/stop/locate/loop), per-sender locate throttle, `audio:transportState` and `audio:state` delivered to the editor and views (new `shared` delivery), transport/arrangement/musicMixer registered in PANELS, transport pop-out body. Not done: arrangement and musicMixer pop-out bodies (need music replica and intents), pop-out buttons, and the in-app size/DPR checks. Typecheck clean; 41 window/workspace tests pass. senior-engineer review done first, no blockers.
