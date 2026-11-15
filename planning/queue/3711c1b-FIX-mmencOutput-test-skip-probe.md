# Task
Status: queued
Overlap-ok: yes
Model: sonnet
Agents: claude
Id: FIX-mmencOutput-test-skip-probe
Release: 1.6.12
Lane: A
Size: small
Depends: FIX-ffmpeg-whitelist-mmencOutput
Owns: test/mmencOutput.test.ts, planning/reports/
Must-not-touch: src/main/mmencOutput.ts security behaviour, other tests' budgets

## Goal
`npm test` fails 3 mmencOutput tests ("sealed output mp4/webm/mkv": `Option mmenc_keyfd not found.`) with the current vendored ffmpeg. The test must skip (as designed in 570c49a6c) when ffmpeg lacks write support; its probe wrongly sees it as capable.
Also re-run and report the 4 real-ffmpeg failures seen in the same run (real FFV1 round trip; PQ metadata x265; single pass vs picture stream + copy mux; real public-safe segment chain FFV1) once the owner's ffmpeg rebuild is final; if still failing, report the assertion.

## Checkpoints
1. Probe checks `mmenc_keyfd` is a known option (e.g. `ffmpeg -h protocol=mmenc` text) before running. Done when `node --import ./test/ts-hooks.mjs --test test/mmencOutput.test.ts` shows 3 pass + 3 skip on the current ffmpeg.
2. Re-run the 4 ffmpeg-real tests; report.

## Manager decisions
Test-only change; never weaken the sealed-output assertions when ffmpeg supports write.
