# Task
Status: queued
Model: sonnet
Id: SEC-scratch-intermediates-composites-bg
Release: 1.6.11
Lane: A
Size: large
Depends: SEC-scratch-intermediates-rest
Owns: src/main/render.ts, src/main/privateRender.ts, src/main/scratch.ts, src/main/animatedWebp.ts, src/main/estimate.ts (privateJobDir use only), src/main/extract.ts (outputStaging use only), tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: close the plain-file exceptions SECURITY.md still lists for protected exports (see report planning/reports/SEC-scratch-intermediates-rest.md "Not done").

Manager decisions (already made):
- Alpha-motion WebM previews and WAV/AVI outputs stay documented exceptions (no duration when written sequentially; header patching); never change the user's chosen format.
- Scene composites need a sealed join that is frame-equal to the stream-copy join: if only the re-encoding concat filter works, keep the exception and record why. Never a silent plain fallback.
- Scratch stays session-wide.

Checkpoints
1. Background pieces: `composeArgs` takes `bg.file` through `scratchFfmpegTransform` input. Done when: parity test (same frames as plain) + marker scan shows no plain bg file.
2. Animated WebP on scratch (`animatedWebp.ts`). Done when: marker scan test.
3. Scene composites / joins: measure sealed join equality; implement or record the exception. Done when: test or SECURITY.md entry with measurement.
4. Remove `stagingTemp`/`outputStaging`/`privateJobDir` plaintext callers that no longer have a user (or keep behind `MM_PROTECTED_STREAMS=0` with a test). Done when: grep shows only the documented callers; full `npm test` and `npm run build` green before the last commit.
