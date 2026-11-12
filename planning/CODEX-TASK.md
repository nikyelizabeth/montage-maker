## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (DAW-E7 cp1)
Done: cp1 pure automation modes + per-sample render (automationModes 9/9)
Next action: DAW-E7b (queue/3570a): plugin lanes, service snapshot, recording, mixer mode button
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-E7

## Goal
Automation with read, write, touch, latch and trim modes on the ARCH-2 shared automation model, including plugin parameter automation, applied sample-accurately in the audio service.

## Scope
- Automation lanes for track parameters (volume, pan, send levels, insert dry/wet) and plugin parameters (stable parameter ids from the host).
- Modes: read, write, touch (writes while touched, returns to read on release), latch (holds the last value after release until transport stop), trim (offset added to the read value).
- Breakpoint and curve editing on lanes; each edit is one undo step.
- Sample-accurate application in the service (value changes at the sample position, not per block).
- Automation data lives in the ARCH-2 `automation` section of the music project. The audio thread reads a snapshot only; no automation data read from the UI thread.
- Plugin parameters that are missing (DAW-E4) keep their lanes, unapplied, with a notice.

## Acceptance criteria (from the addendum, copied)
- "Effect inserts, bypass, dry/wet, drag reorder, copy/paste chains, effect presets, undoable parameter changes, automation modes (read/write/touch/latch/trim where supported), breakpoint and curve editing, sample-accurate or appropriately timed automation."
- "Plugin parameter automation."
- Section 7: "automate effects, save/reopen and render correctly."

## Tests
- Pure mode state machine: touch releases to read; latch holds until transport stop; trim adds offset; write records.
- Sample-accurate fixture: a linear ramp over known samples on a gain stub; offline render equals expected per-sample values (exact).
- Save and reopen: lanes unchanged; plugin lane with missing plugin kept.
- Run touched test files plus `npm run typecheck`.

## In-app checks
One check: draw a ramp on a stub effect's parameter lane, render offline, compare to expected (the test covers the numbers; the check confirms the UI edits). Screenshot the lane.

## Security notes
No new IPC surface beyond the existing audio command set; automation values validated (range, finite numbers) before use.

## Depends on
DAW-E3 (3530), ARCH-2 automation model (3278), DAW-C4 undo (3340), DAW-C8 undoable params (3370).

## Rules
- Read CLAUDE.md first; docs win on conflicts. Never touch the stable 1.2.0 checkout or real user data.
- Track B: add a short "Readiness check" to the report.
- Commit rule: when the task is done, commit your work on develop with a message in the style of git log ("1.6.11 automation: DAW-E7 ..."), after the relevant tests pass. Never leave finished work uncommitted.

ADDENDUM-MIXER-UX-2026-11-07 (owner 01:39 PT): add a per-strip automation mode button (read/write/touch/latch/trim/off) in the mixer, synced with the track header.
