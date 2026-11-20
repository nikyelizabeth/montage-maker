## STATE (updated 2026-11-20 by Claude)
Last commit: 5610e1dff UIREVIEW-FEATURE-acoustic-space-designer-ui stale re-promotion closed
Done: cp1 inventory (report SEC-scratch-intermediates-sequential); cp2 shipped by 3706f/3706g/3706h/3706hb/cp3/cp3b (sealed lanes, segments, j2k, audio; in-app 9/9); cp3 WebP = documented exception in docs/SECURITY.md
Next action: none (stale re-promotion closed)
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: SEC-scratch-intermediates-sequential
Release: 1.6.12
Lane: A
Overlap-ok: yes
Size: large
Depends: SEC-scratch-intermediates-rest (cp1 evidence)
Owns: src/main/render.ts, src/main/privateRender.ts, src/main/jobs.ts (privateJobDir use only), src/main/estimate.ts (privateJobDir use only), src/main/animatedWebp.ts, src/main/sealedOutput.ts, src/main/scratch.ts, src/main/mmencOutput.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules, export defaults and output formats a user chose
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: finish SEC-scratch-intermediates-rest checkpoints 2-3 using only sequential-safe containers (`sequentialMuxerArgs`: MKV/NUT/TS/fragmented MP4).

Manager decisions (already made, from the cp1 session 2026-11-14):
- Measured: a sequential (live) WebM has no duration, so alpha-motion previews and any seek-only user-chosen output (AVI, GIF, WAV, classic MP4/MOV) stay documented exceptions in SECURITY.md. Never change a user's chosen output format to seal it.
- Export intermediates that only the next FFmpeg stage reads (never user-visible) may change container: use NUT/MKV/TS through `runFfmpegSealedSeekable` into scratch, read back through a `ProtectedStreamRegistry` over `openScratch`. Check each intermediate's codec fits (FFV1/PCM in NUT or MKV) and keep preview/export parity.

Checkpoints
1. List every `privateJobDir` intermediate (jobs.ts:1592, estimate.ts:549, extract.ts:1182, render.ts, privateRender.ts) with its container, codec and reader. Done when: table in the report.
2. Move the ones that fit a sequential container onto sealed scratch. Done when: marker scan test for an export reading protected content; preview/export parity test green; in-app export check.
3. Animated WebP intermediate on scratch, or documented exception. Remove plaintext code with no caller. Done when: grep shows the remaining callers are exactly the SECURITY.md exceptions.
