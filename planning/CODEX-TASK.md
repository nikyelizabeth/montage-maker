## STATE (updated 2026-11-20 by claude, re-checked: artifacts/libraw/ still absent)
Last commit: 3d504b2cd COLOUR-RAWb: waiting on owner-supplied LibRaw tarball + sha256; STATE, report, log (Claude)
Done: none
Next action: Owner supplies the LibRaw source tarball (LGPL 2.1 option) with its sha256 in a folder outside the repo; then do checkpoint 1 (pinned build script + DLL load test).
Failing: none (nothing run; Bash was denied this session, so no commit)
Files in progress (uncommitted): planning/CODEX-TASK.md, planning/reports/COLOUR-RAWb.md, planning/CODEX-LOG.md

# Task

Status: ready
Overlap-ok: yes
Model: opus
Agents: claude-opus,claude
Id: COLOUR-RAWb
Release: 1.6.19
Lane: A
Size: large
Depends: COLOUR-RAW
Owns: native/ (new libraw-decode target), scripts/ (LibRaw pinned build script), src/main/images.ts + workers (RAW decode path), src/shared/stillGif.ts, docs/DEPENDENCIES.md, docs/CODEC-LICENSING.md, docs/help (RAW stills), test/raw*.test.ts, planning/reports/COLOUR-RAWb.md
Must-not-touch: stable checkout/data, HEIC rebuild (COLOUR-HEIC), FFmpeg build defaults, purchases, runner/release scripts
Tests: npm run typecheck; targeted raw tests; npm run build:native + test:native; full npm test + build before last commit
Patent: camera RAW patent/licence landscape: record uncertainty, no legal conclusions, no purchases

## Goal
Finish COLOUR-RAW checkpoints 2-3. The licence matrix is in planning/reports/COLOUR-RAW.md.

## Manager decisions (already made)
- Stack: LibRaw (LGPL 2.1 option), built by us from a pinned source tarball (sha256 recorded in scripts/ffmpeg-style versions file), shipped as a separate replaceable DLL, with LGPL notice and relink/replace instructions.
- Do not adopt npm `libraw` (abandoned 2022).
- If the source tarball needs an owner download, log "needs owner" and add it to the report. Do not fetch it unpinned.
- Decode runs in main or a worker, size-capped, with protected RAW decoded in memory only.

## Checkpoints
1. Pinned LibRaw build and DLL loads. Done when a build script runs and a test loads the DLL version.
2. Decode a tiny licence-clean DNG fixture to the timeline still, with exposure/WB/highlights/shadows mapped to GradeSpec. Done when test/raw*.test.ts passes.
3. Remove RAW from `UNSUPPORTED_IMAGE_EXTS` only for the decoded formats, then help page, notices, DEPENDENCIES.md, report, commit.

## Commit rule
Commit each validated checkpoint ending `(Claude)`. Update STATE first.
