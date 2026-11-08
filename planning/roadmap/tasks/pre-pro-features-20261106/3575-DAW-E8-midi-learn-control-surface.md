# Task

Status: queued
Model: haiku
Id: DAW-E8

## Goal
MIDI learn and basic control surfaces: map an incoming controller message to a parameter or transport action, with conflicts refused and limits documented.

## Scope
- Learn mode: the next incoming CC or note on a chosen MIDI input is bound to a target (track volume, track pan, send level, plugin parameter from DAW-E3, transport play/stop/record/locate).
- Mapping table stored per profile (controller setup is not project content), so a mapping never carries project data between profiles.
- Duplicate or conflicting binding refused with a message; unbind and clear-all.
- Transport controllers: play, stop, record, loop toggle.
- Documented limitations in the in-app help and in `docs/SECURITY.md`-style notes: which message types are supported, no SysEx mapping, no MPE per-note mapping.
- MIDI input comes from the audio service (1.6.7 path), not the renderer.

## Acceptance criteria (from the addendum, copied)
- "MIDI controller mapping/learn, transport controllers, control surface support, and synchronization via supported MIDI Clock/MTC, with documented limitations."
- MIDI Clock/MTC sync is NOT in this task: record it as planned in the traceability matrix.

## Tests
- Pure mapping table: learn binds next message; non-matching message ignored; duplicate refused; unbind works.
- Transport binding dispatches the same action as the on-screen button (one code path).
- Run touched test files plus `npm run typecheck`.

## In-app checks
None required beyond the learn dialog opening; optional screenshot.

## Security notes
Mappings contain no protected content; controller messages are validated (channel, range) before dispatch.

## Depends on
DAW-D MIDI input path (1.6.7), DAW-E3 (3530) for plugin-parameter targets.

## Rules
- Read CLAUDE.md first; docs win on conflicts. Never touch the stable 1.2.0 checkout or real user data.
- Track B: add a short "Readiness check" to the report.
- Commit rule: when the task is done, commit your work on develop with a message in the style of git log ("1.6.11 control: DAW-E8 ..."), after the relevant tests pass. Never leave finished work uncommitted.
