# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E8b
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E8b, 3575c-FIX-REVIEW-1.6.11-midi-control
Owns: planning/reports/UIREVIEW-DAW-E8b.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT, template planning/templates/UIREVIEW-TEMPLATE.md). You did NOT build this screen; review it strictly and independently. Screen: Controller mapping dialog (src/renderer/src/components/music/MidiLearnDialog.tsx), opened from Music Studio > Mixer > Tools > "Controller mapping…".
There is no mconcept board for this dialog: judge it against the shared Dialog/Button/Notice components, docs/spec/ux-guidelines.md and the UX philosophy addendum (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md).
Evidence: planning/app/shots/daw-e8b-midi-learn-1366x768.png (check planning/app/checks/daw-e8b-midi-learn.mjs). Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e8b-midi-learn.mjs` after 3575c, and in EVERY theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast).

Known observations from the builder (verify, do not trust):
- The dialog is narrow (about 262 px at 1366x768): the row label, "Not bound" text and Learn button do not align in columns.
- The "Controller mapping…" button sits inside the collapsed "Tools: recorder, metronome, tuner" disclosure: low discoverability. Is it also reachable from Ctrl K / a menu (command registry)?
- The Record row is learnable but Record is not dispatched (deferred); 3575c should fix or hide it. Confirm the final state is honest.
- Only the empty "no MIDI inputs / nothing bound" state could be shot (no hardware): the armed ("Move a control or press a key…"), refusal (Notice warn) and bound states need a stubbed shot or are listed as untested.

## Checkpoints
1. Read the shot(s) yourself; check themes, 1366x768 usability, keyboard/focus (Tab order, Escape, focus return), and the standing rules in planning/CURRENT-RULES.md.
2. Write planning/reports/UIREVIEW-DAW-E8b.md: verdict PASS or FAIL, then a difference table (element | expectation | app | difference | severity) and a second usability table (duplicate controls, priority tier, labels, registry access, next step obvious, clutter, small window, keyboard).
3. If any high or medium finding: write ONE fix task `planning/queue/3575c1a-FIX-DAW-E8b-learn-dialog-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/MidiLearnDialog.tsx, src/renderer/src/components/music/Mixer.tsx (button placement only), planning/app/checks/daw-e8b-midi-learn.mjs, docs/help/music/controllers.md, Depends: UIREVIEW-DAW-E8b) and say a single follow-up review `3575c1b-UIREVIEW-DAW-E8b` follows it (review-loop cap: one review + one fix round, further items to queue-hold). Then Status: done.
4. If PASS: Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report with git add -f.

## Manager decisions (already made by the builder)
- Dialog lists every transport action and each track's volume/pan; mapping is per profile, not project content.
- Record row stays listed until 3575c decides (fix or hide); the reviewer judges the result.
