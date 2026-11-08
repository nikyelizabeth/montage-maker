# Report

Task: T26-2-hdr-build-step-2 (HDR plan task 2 = A2) · Result: done (one in-app check not run, see below)

See `planning/REPORT.md` for the full text (same content). Summary: HDR / BT.2020 sources are tone-mapped to SDR in export segments, background pieces, overlay video layers and preview proxies; SDR keys and graphs unchanged (goldens). Commit `ba885ec`. typecheck clean, 514/514 tests, build OK. Deviation: `test/hdrSpike.test.ts` (an older untracked file) was committed by accident and could not be unstaged because the commands were refused. No in-app checks run.
