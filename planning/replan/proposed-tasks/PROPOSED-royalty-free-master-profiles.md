# Proposed task (for the manager to place) — from RESEARCH-codec-alternatives-feasibility (3514e)

Id: FEATURE-royalty-free-master-profiles
Model: sonnet
Lane: A
Size: medium
Depends: 3514d (backend registry / distribution profile — needs re-queue), 3514ec checkpoint 2 (editor import results)
Owns: src/shared/exportFormats.ts (new format rows), src/main/encoderArgs.ts, export dialog option lists, tests, docs/help export page, planning/reports
Must-not-touch: existing export defaults, existing Edit master (MOV) behaviour, project format

## Goal
Add royalty-free-implementation professional masters next to "Edit master (MOV)", all verified to encode and
decode in the shipped FFmpeg (docs/benchmarks/codec-alternatives-1.6.10.md):
1. DNxHR master — HQ 8-bit / HQX 10-bit / 444 10-bit, MOV and MXF OP1a (2x faster than prores_ks HQ at equal quality).
2. Archive (lossless) — FFV1 v3, 16 slices, slice CRC, MKV, with PCM/FLAC audio.
3. Separate masters — image sequence (PNG 16-bit, TIFF 16-bit, OpenEXR half, DPX 10-bit) + WAV 24-bit.
4. Optional: CineForm (cfhd) 422 10-bit and RGBA 12-bit (alpha) MOV, labelled with neutral user-facing names.
No default change. User-facing names follow the ProRes rule (neutral names; true codec identity in
diagnostics/docs). Tests: argument building per row, ffprobe of each output (codec, pix_fmt, alpha), a 2 s
harness export per row. Docs/help page + screenshot. Never write x264 4:2:2 10-bit intra into MOV (misdecodes,
see benchmark §1).
