## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (SEC-scratch-intermediates-composites-bg-impl final)
Done: cp1 (bg sealed), cp2 and cp3 recorded as measured exceptions, cp4 audit; full npm test 6656 pass 0 fail, build ok, MAP regenerated.
Next action: none for this task; remainder is queue/3706id-SEC-scratch-intermediates-composites-webp.md.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-scratch-intermediates-composites-bg-impl
Release: 1.6.11
Lane: A
Size: large
Depends: SEC-scratch-intermediates-composites-bg
Owns: src/main/render.ts, src/main/bgSegments.ts, src/main/segmentContainer.ts, src/main/scratch.ts, src/main/sceneGraph.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: seal background pieces and scene composites of protected exports. Design findings are in planning/reports/SEC-scratch-intermediates-composites-bg.md (read it first, do not re-survey).

Manager decisions (already made):
- Same pattern as sealed lanes: write each piece/composite as a sealed scratch file (`scratchFfmpegWrite`, fragmented MOV, per-run, never reused across runs), join with `sealedConcatFilter` (FFV1 in fragmented MOV, frames equal to the plain copy-join). The "concat filter is not frame-equal" exception text in SECURITY.md is wrong for the FFV1 path: prove it with a parity test instead of assuming.
- Alpha-motion WebM and WAV/AVI stay documented exceptions. Never change the user's chosen format. Never a silent plain fallback: when a case cannot be sealed, the whole protected run takes the documented fallback as one unit (like `segSeal`).
- Animated WebP: sealing only the converted output gains nothing while `localFile` hands sharp a decrypted plain copy; do it only together with a sharp-from-buffer decode (`protectedBuffer`) and a `localArgs` scratch result (mmenc lease), or record the exception.

Checkpoints
1. `encodeBgPiece` writes a sealed scratch file when `protectedRun && sealScratch` (map piece.file -> sealed path, like `segSeal.files`); `joinBackground` and the inline join near `render.ts` "bg_" use `sealedConcatFilter`; transitions (`join.a/b`), stacked layers (`comp`) and slice pads (`sliceInput`) read the sealed paths as `-i` (localArgs resolves scratch to `mmenc:`). Done when: parity test (decoded frames equal to the plain run for a multi-piece bg, a transition bg and a stack) + marker scan shows no plain bg file in the work/cache folders.
2. Scene composites written sealed and joined with `sealedConcatFilter`. Done when: frame-equality test against the copy-join, marker scan, SECURITY.md exception text replaced by the measurement.
3. Animated WebP per the decision above. Done when: marker scan test or recorded exception.
4. Remove or flag-gate (`MM_PROTECTED_STREAMS=0`) plaintext `privateJobDir`/`outputStaging`/`stagingTemp` callers that lost their user. Done when: grep shows only the documented callers; full `npm test` and `npm run build` green before the last commit.
