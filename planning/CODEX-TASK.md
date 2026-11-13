## STATE (updated 2026-11-12 by claude-opus)
Last commit: (cp2+cp3, this commit); cp1 = 3322c7a7
Done: cp1 licence step + DSP (stretchDsp.ts, timeStretch 9/9); cp2 clip model src/shared/music/clipStretch.ts (ClipStretch, stretchKey cache via source.stretchKey, baseOf inverse map, planStretch/stretchCommand) + model.ts setClipStretch + clip.stretch validation; cp3 main: deriveAudio `transform` (in-memory, reverse uses it too), src/main/stretchAudio.ts (float WAV parse/write, stepwise stretchTransform); clipStretch 6/6 (render via job: exact length, pitch, source hash unchanged, new params differ, encrypted only)
Next action: cp4 IPC `audio:derive:stretch` in src/main/audioPlaybackIpc.ts (like audio:derive:clips: readMusic, planStretch, cached/reset return without render, deriveFromPlan with stretchTransform, wavSizeProblem on outputLength) + preload + renderer ClipStretchControls in MusicInspector (ratio, semitones, quality with CPU cost, Apply/Reset; one musicCommand), help page docs/help/music/time-stretch.md, in-app check 2x render; cp5 full tests/build/report/follow-up 3580b.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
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


## Owner decision 2026-11-06 20:54 PT (binding)
Read planning/roadmap/DECISION-2026-11-06-licensing-split.md sections 2 and 3 first: replaceable backend, written comparison of Signalsmith Stretch (MIT) / SoundTouch (LGPL 2.1) / Rubber Band (GPL/commercial) on quality, CPU, latency, range, realtime behaviour and future web/WASM compatibility, licence-safe default, no purchase, keep the Rubber Band slot for a possible later commercial licence.
