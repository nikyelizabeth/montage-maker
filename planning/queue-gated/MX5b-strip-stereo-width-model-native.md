# Task

Status: gated
Model: sonnet
Agents: claude-sonnet
Id: MX5b-strip-stereo-width-model-native
Release: 1.6.11
Lane: A
Size: large
Depends: MX5-strip-inserts-sends-gr
Gate: G4 (project format change: new per-track `width` field). Manager approval required before moving to queue/.
Owns: src/shared/music/model.ts, src/shared/music/stereoWidth.ts, src/shared/music/mixer.ts, native/audio-service/src/RtEngine.h, native/audio-service/src/Dsp.h, src/shared/audioProtocol.ts, src/renderer/src/components/music/Mixer.tsx
Must-not-touch: planning/CODEX-TASK-B.md, src/main/ migrations unless the manager approves the migration step

## Goal
MX-5 part 3: per-channel stereo width and phase invert applied in the audio service, automatable.
Phase invert already exists (`MusicTrack.invert`, `polaritySign` in src/shared/music/mixer.ts, the RtEngine `invert` flag). Stereo width does not exist yet.

## Reference maths (already written)
src/shared/music/stereoWidth.ts (`applyStereoWidth`, `widthBuffers`, `widthProblem`, range 0..2, default 1). Fixtures: test/stereoWidth.test.ts (6 tests, passing). The native code must match these results.

## Checkpoints
1. Model: add optional `width?: number` to MusicTrack in model.ts; absent = 1. Validation via `widthProblem`. Project load/save round-trip test. Done when: a round-trip test passes and an absent field loads as 1 (no format version bump unless the manager's G4 decision says so).
2. Native: stereo width stage in RtEngine after polarity, before the insert chain (pre-fader), one multiply per sample, no allocation, no lock. Done when: a native test compares the output buffer to the JS fixture within 1e-6 for width 0, 0.5, 1, 2 and inverted polarity.
3. Protocol and command: `setTrack` carries width; the engine receives the new value through the existing parameter path. Done when: `node --import ./test/ts-hooks.mjs --test test/stereoWidth.test.ts test/musicMixer.test.ts` pass.
4. Automation: width as an automation target if the automation lane system already supports per-track parameters; if not, record it as a follow-up and do not invent a lane system. Done when: the decision is in the report.
5. Mixer UI: width knob next to the pan knob using the shared knob component (no new control style). Mockup check against planning/designs/concept/ and an in-app check at 1280x800. Done when: the UI review task (MX5b1) is queued.

## Rules
Model sonnet (audio thread + project format). Senior-engineer design review BEFORE checkpoint 2 (once per design). Full `npm test` (+ `npm run test:native`) and `npm run build` before the last commit. Never block the RT thread on IPC, disk or locks.

## Manager decisions
- Width range 0..2 with 1 = unity (100 %), matching the reference maths. Chosen by the builder; record in DESIGN-DECISIONS if the UI shows percent.
- Order: polarity, then width, then inserts (pre-fader), matching RtEngine's existing polarity position.
