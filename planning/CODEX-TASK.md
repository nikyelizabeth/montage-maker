## STATE (updated 2026-11-19 by claude-opus)
Last commit: 569db7d0f LEGAL-public-safe-stills-without-mjpeg cp1-3 (already on develop; logged done 2026-11-14)
Done: cp1, cp2, cp3, cp4 (stale re-promotion; re-verified: test/publicSafeMainCallSites.test.ts 8/8 pass, docs/CODEC-LICENSING.md has no "Open blocker")
Next action: none; task done (follow-up queue/3600os2d from the original run)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: LEGAL-public-safe-stills-without-mjpeg
Release: 1.6.11
Lane: A
Size: medium
Depends: LEGAL-public-safe-ffmpeg-release-profile-rest (done)
Owns: src/main/encoderArgs.ts, src/main/thumbs.ts, src/main/frameStrip.ts, src/main/customThumb.ts, src/main/projectPreviews.ts, src/main/homeBackground.ts, src/main/library/embedder.ts, src/main/benchmark.ts, src/shared/codecBackends.ts (INTERNAL_ENCODER_USES only), docs/CODEC-LICENSING.md, test/
Must-not-touch: scripts/ffmpeg/profiles.json allow-list (owner/legal decision), planning/release-auto.ps1, native/, storage encryption format (thumbs stay `<hash>.jpg` / `.jpg.enc` names unless a migration is designed)
Patent: none known (routing to an already-allowed encoder)

## Why
Found by LEGAL-public-safe-ffmpeg-release-profile-rest (report planning/reports/LEGAL-public-safe-ffmpeg-release-profile-rest.md): the public-safe FFmpeg (release builds) has no `mjpeg` encoder (registry `patent: pending-review`, not on the allow-list). Every still that FFmpeg writes as JPEG therefore fails in a release build: video thumbnails, frame strips, custom thumbnails, home preview frames, home backgrounds, library embedding frames, benchmark stills. `test/mediaTabPreviewsPackaged.test.ts` fails 2/4 ("video thumb missing", "Default encoder for format image2 (codec mjpeg) is probably disabled") whenever `dist/win-unpacked` holds a public-safe package (it does in lane A since 2026-11-14). This blocks any public-safe release (owner-controlled, inactive) and turns lane A's full `npm test` red while that dist/ exists.

## Manager decisions (already made)
- Do NOT add `mjpeg` to the public-safe allow-list (allow-list changes only by owner decision after legal review). Route instead: public-safe stills use the `png` encoder (allowed, LGPL). Private builds keep their mjpeg arguments byte-identical (pin them in tests).
- Consumers that need JPEG bytes (cache files named .jpg, encrypted .jpg.enc, `mediaProtocol` mime) either convert the PNG with sharp (`.jpeg()`, already in the product) or accept PNG bytes; pick per site, keep cache names and the encryption format unchanged, no migration.
- Split's Motion-JPEG *video* keep-format stays refused in public-safe (encoderArgs PUBLIC_SAFE_NO_VIDEO).
- Also check every other implicit default encoder in public-safe (outputs named .jpg/.gif/.mp4 without `-c:v`, `gif` encoder for still/animated GIF export): route or refuse with a reason.

## Checkpoints
1. Shared helper in src/main/encoderArgs.ts, e.g. `stillFrameArgs(profile)` (file) and `stillPipeArgs(profile)` (image2pipe): private = today's `-q:v N` mjpeg args, public-safe = `-c:v png` (+ sharpâ†’JPEG where the consumer needs JPEG). Done when a unit test pins private args byte-identical and public-safe args only use allow-listed encoders (`allowedEncoders('public-safe','win')`).
2. Route thumbs.ts (file + pipe), frameStrip.ts (pipe + file), customThumb.ts, projectPreviews.ts home frame, homeBackground.ts, library/embedder.ts, benchmark.ts stills through it; INTERNAL_ENCODER_USES updated. Done when `test/mediaTabPreviewsPackaged.test.ts` passes 4/4 with the public-safe `dist/win-unpacked` present AND with the private vendor binary, and extend test/publicSafeMainCallSites.test.ts with a real public-safe encode of each still path (vendor/ffmpeg-public-safe).
3. GIF/other implicit defaults: audit `runFfmpeg` outputs for implicit encoders; route or refuse in public-safe with a clear reason. Done when a grep-backed test lists every still/GIF output site and its public-safe encoder.
4. Full `npm test` (0 fail), typecheck, build; docs/CODEC-LICENSING.md "Open blocker" bullet replaced by the routing; report + log; commit per checkpoint.

## Rules
No purchases, no publishing, no allow-list change, no legal conclusions. Thumbnails/protected media: never write unencrypted derived stills for protected media (keep the existing encrypt-on-write paths).
