# Task

Status: queued
Model: sonnet
Id: DAW-E9

## Goal
Time-stretch and pitch shift for audio clips with selectable quality/performance modes, non-destructive, with the DSP library chosen under a commercial-compatibility check.

## Scope
- Clip stretch ratio and pitch offset fields in the clip model (source file never modified; derived render cached and invalidated on parameter change).
- Quality modes: draft (fast), normal, high (formant-preserving where the library supports it). Modes shown with their CPU cost.
- Offline render path (DAW-B8) and real-time playback path share one processor configuration; any difference is documented.
- Licence step FIRST: check the current licence of each candidate library (for example, GPL or commercial-only libraries cannot be bundled into the proprietary app). Pick a commercially compatible option, or write a minimal own implementation if none fits; record the choice and reasoning in `docs/THIRD-PARTY-AUDIO.md` and the ADR. Do not bundle a library whose terms are not verified.
- Basic beat warp: clip-level warp markers that map to stretch segments (no transient detection; that is later).

## Acceptance criteria (from the addendum, copied)
- "Sample-level waveform editing ... time stretch and pitch shift with adjustable quality/performance modes."
- "Destructive operations must be explicit and backed up; default to nondestructive processing with undo and source preservation."
- "Check current, exact licenses and transitive dependencies before committing."
- Section 7: "offline export should match expected musical timing."

## Tests (deterministic fixtures)
- 440 Hz sine stretched to 2x length: output length exact (sample count), pitch within 5 cents.
- +12 semitone shift: output frequency 880 Hz within 5 cents.
- Source file hash unchanged after stretch and render.
- Parameter change invalidates the cache; the new render differs.
- Protected profile: derived files encrypted, no plaintext temp media.
- Run touched test files plus `npm run typecheck`.

## In-app checks
One check: stretch a clip to 2x in Music Studio on the test instance, render, confirm the output length in the render summary. Screenshot.

## Security notes
Derived files stored with the same protected-media rules as recordings (DAW-C9); no source path leaks in logs.

## Depends on
DAW-B7 (3280), DAW-B8 (3285), DAW-C6 (3350), DAW-C9 (3380).

## Rules
- Read CLAUDE.md first; docs win on conflicts. Never touch the stable 1.2.0 checkout or real user data.
- Track B: add a short "Readiness check" to the report.
- Commit rule: when the task is done, commit your work on develop with a message in the style of git log ("1.6.11 audio: DAW-E9 ..."), after the relevant tests pass. Never leave finished work uncommitted.
