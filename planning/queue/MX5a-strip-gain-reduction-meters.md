# Task

Status: queued
Model: sonnet
Agents: claude-sonnet
Id: MX5a-strip-gain-reduction-meters
Release: 1.6.11
Lane: A
Size: medium
Depends: MX5-strip-inserts-sends-gr
Owns: native/audio-service/src/Dsp.h, native/audio-service/src/RtEngine.h, src/shared/audioProtocol.ts, src/main/audioService.ts, src/renderer/src/components/music/Mixer.tsx, src/renderer/src/components/music/Strip.tsx, test/audioInserts.test.ts, test/audioProtocol*.test.ts
Must-not-touch: planning/CODEX-TASK-B.md, planning/queue-gated/, src/shared/music/model.ts (project format: gate G4), docs/MAP.md (regenerate only if a module contract changes)

## Goal
MX-5 part 2: gain-reduction meters on mixer strips for built-in compressors (and limiter/gate if they report it), read from the audio service. Split from MX5-strip-inserts-sends-gr: the native `grDb` atomic already exists in native/audio-service/src/Dsp.h (compressor "for the insert strip"); this task only plumbs it out.

## Audio-thread note
Reading an existing atomic on the audio thread is allowed. Any new status message must be produced off the audio thread (the RT thread never waits on IPC, disk or locks). Mark any change beyond that and stop for review.

## Checkpoints
1. Native: publish the per-insert gain reduction (dB, <= 0) of each active insert on the status path, at the existing status cadence, with no new lock on the audio thread. Done when: native tests pass (`npm run test:native` or the audio-service test target) and a unit test checks the status record carries the value for a compressor fixture and 0 for a bypassed insert.
2. Protocol: add the status field in src/shared/audioProtocol.ts with a range check (negative or zero dB only, else refused). Done when: `node --import ./test/ts-hooks.mjs --test test/audioProtocol*.test.ts` passes (or the new test file added here passes).
3. Renderer: a small gain-reduction meter on the mixer strip (existing meter components and tokens only, no new control style). Shows 0 when no compressor is active. Done when: typecheck passes and one harness check at 1280x800 shows the meter in the mixer strip (screenshot in planning/app/shots/, committed with git add -f).

## Rules
Reuse existing meters and design tokens (docs/design-system/). Model sonnet (native/audio). Keep finished checkpoints committed on develop with subject "1.6.10 mixer: MX5a ... (Claude)". Full `npm test` and `npm run build` once before the last commit.

## Manager decisions
- Plugins that report GR (VST3 host) are NOT in this task; they are owned by task 3551d-MX5d-plugin-reported-gain-reduction (Depends MX5a + 3530a), not "wait". Built-in compressor and limiter only.
- The meter reads the existing grDb atomic; no new DSP.
