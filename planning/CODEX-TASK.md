# Task
Status: done
Overlap-ok: yes (manager 2026-11-14)
Model: sonnet
Agents: claude
Id: FIX-ffmpeg-whitelist-mmencOutput
Release: 1.6.12
Lane: A
Size: small
Owns: test/ffmpegProtocolWhitelist.test.ts, src/main/mmencOutput.ts (whitelist args only), planning/reports/

## Goal
develop npm test is red again: test/ffmpegProtocolWhitelist.test.ts "every direct FFmpeg spawn site has a recorded whitelist decision" â€” new spawn site src/main/mmencOutput.ts (from SEC-mmenc-write-sequential) has no recorded decision. Confirm it passes an explicit -protocol_whitelist with only what it needs (mmenc + pipe/file as required; never network protocols) and record the decision with its reason. Do not loosen the test.
Also seen in the same run (logs/laneb-check for lane-b cc5fadf84f): "native real-time core: all headless tests pass" failed on multicore worst-join / perf-timing overhead while the PC was busy (owner FFmpeg build 21:31-21:37). Re-run npm run test:rt twice on an idle moment; if it fails only on timing budgets under load, report it as a timing-sensitive candidate in planning/reports/FLAKY-CANDIDATES.md (do not change budgets); if it fails consistently, report the failing assertion.
FULL npm test before commit.
