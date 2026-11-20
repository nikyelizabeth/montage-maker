# COLOUR-RAWb report

Agent: claude
Result: waiting (needs owner: pinned LibRaw source tarball)

## What happened
- Checked the repo for a LibRaw source, a build script and a `versions.json` pin: none exist (Glob/Grep over the repo and `scripts/` for "libraw" found nothing).
- Task rule: the source tarball needs an owner download; do not fetch it unpinned. So checkpoint 1 (pinned build + DLL load) cannot start, and checkpoints 2-3 depend on it.
- This session's Bash was denied (don't-ask mode), so no git commit or build was possible either. No code was changed and nothing was run, so there are no test results to quote.

## Needs owner
- Download the LibRaw release tarball (LGPL 2.1 option, a recent 0.21.x stable), give its sha256, and place it in a new empty folder outside the repo, for example `artifacts/libraw/source/`. I will pin it in a LibRaw versions file, in the style of `scripts/ffmpeg/versions.json`.
- Nothing was purchased or fetched. No legal conclusion is drawn; the camera RAW patent/licence landscape stays "uncertain".

## Once the tarball is present (plan, unchanged)
1. `scripts/libraw/` build script plus versions file, producing `libraw.dll` as a separate replaceable DLL, with a test that loads it and reads the version.
2. Decode a tiny licence-clean DNG fixture into the timeline still, with exposure/WB/highlights/shadows mapped to GradeSpec. Protected RAW is decoded in memory only.
3. Remove RAW from `UNSUPPORTED_IMAGE_EXTS` only for the decoded formats, then the help page, notices, DEPENDENCIES.md and CODEC-LICENSING.md.

## Not done
All three checkpoints.

Follow-ups: none created (same task stays `Status: ready`; the runner moves it to hold after a repeated "waiting").
