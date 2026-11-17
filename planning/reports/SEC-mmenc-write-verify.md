# SEC-mmenc-write-verify
Agent: Claude
Result: done

## What
Verified the sequential sealed `mmenc:` output against the owner's rebuilt FFmpeg.

- Bug found and fixed in `src/main/mmencOutput.ts`: `-mmenc_keyfd` / `-mmenc_header` were placed before the inputs, so FFmpeg read them as lavfi input options ("Option mmenc_keyfd not found"). They now sit right before the output URL.
- New test in `test/mmencOutput.test.ts`: classic `-f mp4` (needs seek-back) exits non-zero and leaves nothing but the `.part` that the helper removes on failure.

## Tests
`node --import ./test/ts-hooks.mjs --test test/mmencOutput.test.ts`: 7 tests, 7 pass, 0 fail, 0 skipped (before the fix: 3 pass, 3 fail, "Option mmenc_keyfd not found"). `npm run typecheck`: clean.
Byte scan: the mp4/webm/mkv tests assert no `ftyp`/EBML marker appears in the sealed file.

## Not done / notes
- `npm run ffmpeg:audit` ran on the full GPL `vendor\ffmpeg` and reports the public-safe profile FAIL (disallowed encoders, --enable-gpl); that is expected for this binary. No public-safe binary exists, so a public-safe PASS is still open (not a mmenc issue).
- Full `npm test` was not run (focused small change, test file + typecheck only).
- SEC-scratch-intermediates-rest is now runnable.
