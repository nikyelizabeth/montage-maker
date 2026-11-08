# Task

Status: queued
Model: haiku
Id: PREP-1.6.8

## Goal
Release preparation for 1.6.8 after the QA gate passes.

## Scope
- Version 1.6.8 in the package metadata (only what the release process needs).
- `docs/HANDOFF.md` ("Exact next step", verification log) and `docs/CHECKLIST.md` (DAW-E status, honest partial labels) updated to match what was actually built and tested.
- One full check run: `npm run typecheck`, `npm test`, `npm run build`.
- Feature matrix and "Unresolved issues" updated with the deferred items: CLAP/AU/LV2 staged only; MIDI Clock/MTC sync; de-esser, noise reduction, de-click, transient tools, harmonies, dialogue cleanup, breath detection, note-level vocal editing; macOS and Linux unverified.

## Rules
- Do not change product behaviour in this task.
- Never touch the stable 1.2.0 checkout or real user data.
- Commit rule: when the task is done, commit your work on develop with a message in the style of git log ("1.6.8 prep: PREP-1.6.8 ..."), after the checks pass. Never leave finished work uncommitted.
