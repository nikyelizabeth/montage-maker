## STATE (updated 2026-11-10 by claude)
Last commit: 30e63ab9 (lane B, already contains the fix)
Done: FIX-encoder-golden-av1 (verified no-op; report planning/reports/FIX-encoder-golden-av1.md)
Next action: none; manager may delete this file
Failing: none (encoderGolden+av1Cpu+codecBackends 21 pass, 0 fail, 1 skipped)
Files in progress (uncommitted): none

# Task
Status: done (superseded: lane B FIX-encoder-golden-after-av1-cpu, merged in 30e63ab9; test/encoderGolden.test.ts passes on develop. Manager: delete this file.)
Model: haiku
Id: FIX-encoder-golden-av1
Release: 1.6.11
Lane: A
Size: small
Depends: none
Owns: test/golden/encoder-args.json, package.json (one script line), planning/reports
Must-not-touch: src/ (the encoder arguments are correct), every non-AV1 golden row

# Goal
`npm test` has one failure on develop: test/encoderGolden.test.ts "encoder arguments for SDR are unchanged". Cause (verified 2026-11-10 by claude-opus in ARCH-codec-backends-and-build-profiles): commit b1b07edb (FEATURE-av1-cpu-encoder) deliberately sends AV1 with Quick Sync/AMF encoder refs to SVT-AV1 on the CPU (asserted by test/av1Cpu.test.ts "anything else is SVT-AV1 on the CPU") but did not refresh the golden, which still expects av1_nvenc for qsv:0, qsv:-1 and amf:0. Refresh ONLY the mp4-av1 rows; nothing else may change.

# Manager decisions already made
- This is a baseline refresh with a stated cause (deliberate change in b1b07edb), not a fix to make an unexplained diff pass.
- `UPDATE_GOLDEN=1 node â€¦` (and a node -e wrapper) is refused in unattended sessions. Use a tiny script `scripts/update-encoder-golden.mjs` that sets `process.env.UPDATE_GOLDEN='1'` and spawns `node --import ./test/ts-hooks.mjs --test test/encoderGolden.test.ts` with that env, exposed as `npm run golden:encoder:update`; or edit the JSON rows by hand.

## Checkpoints
1. Regenerate test/golden/encoder-args.json. Done when `git diff --stat` shows only that file (and the script/package.json line) and every changed key starts with `format/mp4-av1/qsv:` or `format/mp4-av1/amf:` (idr rows unchanged: libsvtav1 and av1_nvenc both give `-forced-idr 1`).
2. `node --import ./test/ts-hooks.mjs --test test/encoderGolden.test.ts test/av1Cpu.test.ts test/codecBackends.test.ts` all pass; full `npm test` 0 failures; report; commit.
