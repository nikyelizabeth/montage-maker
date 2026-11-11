## STATE (updated 2026-11-10T23:30 by claude-opus)
Last commit: (cp3 commit, this one) public-safe package check; cp1 = c4bd5221, cp2 = cba4fb88
Done: cp1, cp2 (build ok, ffmpeg:audit PASS 20 encoders, compliance:manifest PASS, publicSafeMontage vs vendor/ffmpeg-public-safe 4/4), cp3 (npm run dist:public-safe exit 0, shipped ffmpeg audit PASS, no static binaries, baked public-safe)
Next action: cp4 — full npm test + npm run build (also restores the private out/ bundle), MAP check, report, qa-engineer (sonnet)
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: ARCH-codec-public-safe-binary-and-estimates
Release: 1.6.11
Lane: A
Size: medium
Depends: ARCH-codec-public-safe-segments-and-binary (done/partial); cp2 and cp3 also need the SVT-AV1 source in artifacts/ffmpeg/src (FEATURE-av1-cpu-encoder-build)
Owns: src/shared/estimate.ts (segment byte priors only), src/main/estimate.ts (segbytes record key only), scripts/ffmpeg/, scripts/dist.mjs (profile packaging only), tests, docs/legal/DISTRIBUTION-PROFILES.md, docs/CODEC-LICENSING.md, planning/reports
Must-not-touch: project/preset format (G4), export defaults and any output/cache path or estimate value in the private profile, release-auto.ps1, UI, repo visibility / publishing

# Goal
Finish ARCH-codec-public-safe-segments-and-binary (3495u2c): public-safe segments are FFV1 in `.mov` now (commits 47aa8712, 0a4fd03d + cp5 commit). Left: the estimator's segment-size priors for FFV1, a real public-safe FFmpeg binary, and a real public-safe package check. Read planning/reports/ARCH-codec-public-safe-segments-and-binary.md and docs/legal/DISTRIBUTION-PROFILES.md ("Internal intermediates", "Enforcement") first.

# Manager decisions already made (claude-opus, 3495u2c)
- Public-safe segment container is `.mov`, NOT `.mkv`: MKV's 1 ms timestamps duplicated 12-13 of 107 frames after overlay (measured); MOV keeps the 1/90000 timescale and is frame-exact (test/segmentContainer.test.ts). Do not switch to MKV.
- Public-safe segments are always made on the CPU (`segmentEncoderFor` returns CPU_ENCODER), cache tag `ffv1`, files `.mov`, so private and public-safe caches never mix.
- The export's disk preflight (`estimateBytes` in render.ts) sizes public-safe segments at 8 bits/pixel (10 for HDR) via `segmentBitsPerPixel`; private stays 0.12 (unchanged).
- Private profile: no output, path, cache key or estimate change of any kind.
- SVT-AV1 source: if GitLab still returns 406, the GitHub mirror (github.com/AOMediaCodec/SVT-AV1 tag v1.8.0) may be used ONLY if its archive content is verified against the GitLab release (same tree; record both sha256 in versions.json and the report). Never use an unverified source. If neither works: `blocked`, needs a manual download by the owner (log it), and do cp1 anyway.

## Checkpoints
1. Estimator priors for FFV1 segments (QA finding from 3495u2c): `SEGMENT_BYTES_PER_MPF` (src/shared/estimate.ts) gets public-safe values matching `segmentBitsPerPixel` (video â‰ˆ 8 bits/px; joins the same; image/black scaled likewise), selected by build profile; the learned `segbytes|<encoder>` key (src/main/estimate.ts lines ~147, ~347, ~505) includes the profile (e.g. `segbytes|ffv1|x264`) in public-safe only, so FFV1 sizes never feed private priors. Done when a test shows private priors/keys byte-identical and public-safe disk estimates â‰¥ a real FFV1 segment's size.
2. Real public-safe binary: with SVT-AV1 in artifacts/ffmpeg/src, `npm run build:ffmpeg -- --profile public-safe`, then `npm run ffmpeg:audit -- --profile public-safe vendor/ffmpeg-public-safe` and `npm run compliance:manifest -- --profile public-safe` PASS. Done when both pass; else record `blocked` (named missing download) and skip 3.
3. Package check (only if 2 passed): MM_BUILD_PROFILE=public-safe packaging through scripts/dist.mjs with `dev` identity, no upload; resources/ffmpeg passes the audit, no ffmpeg-static binary inside, and test/publicSafeMontage.test.ts passes against vendor/ffmpeg-public-safe (segments FFV1 .mov, AV1 via libsvtav1). Never publish.
4. Full npm test + build, MAP, report, commit; qa-engineer (sonnet) review.

Commit rule: one commit per completed checkpoint, subject ends with `(Claude)`; STATE updated before each commit.
