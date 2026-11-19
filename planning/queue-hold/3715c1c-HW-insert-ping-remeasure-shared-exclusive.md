# 3715c1c HW: re-measure the hardware insert ping (shared 441 + exclusive 1152) with the 3715c1a consensus ping

Status: queued
Model: opus
Agents: claude-opus
Id: 3715c1c-HW-insert-ping-remeasure-shared-exclusive
Release: 1.6.12 follow-up (not a release blocker)
Lane: A
Size: small
Depends: 3715c1a (done: commits 216e53373 cp1, 4b1427b6d cp2, cp3 help); owner present with the Scarlett Solo 3rd gen and the Output R -> Input 2 loopback cable (manager confirms in this file or the owner says so in chat)
Owns: planning/app/checks/hw-insert-ping-scarlett.mjs, planning/hw-results/, planning/reports/3715c1c-*.md
Must-not-touch: native/audio-service/**, src/** (measurement only), device/driver settings, the stored device round trip (DAW-ASIO2d)
Tests: none beyond the check (hardware run via planning/hw.ps1 check ..., QUIET a few minutes)

Held because: cp4 of 3715c1a needs the owner and the cable; the manager moves this into planning/queue when the owner confirms presence.

## Checkpoints
1. QUIET mode (rule: QUIET hygiene). Run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-insert-ping-scarlett.mjs` on wasapi-shared 441 and wasapi-exclusive 1152 (same settings as 3715c1). The check calls audio:pingHardwareInsert, which now pings up to 5 times and needs 3 agreeing within 1 sample. Done when: result JSONs saved in planning/hw-results/HW-INSERT-PING-3715c1c-*.json; shared is either refused with "The round trip changed between measurements (x..y samples)..." or returns a value whose repeat pings agree; exclusive returns 10127 (or the current stable value) with attempts = 3.
2. Report planning/reports/3715c1c-HW-insert-ping-remeasure.md with the JSONs, driver/firmware versions, attempts/silent counts. If shared still returns a value, run the real-time bounce null test from 3715c1 on it and record the result.

## Manager decisions (already made in 3715c1 / 3715c1a)
- No engine change from this evidence; shared mode stays the default backend; hardware inserts are warned and guarded in shared mode, never hidden.
- Consensus rule: 5 pings max, 3 agree within 1 sample, median of the agreeing group; silent pings counted and reported.
- The 2f xrun filter does not count these jumps; do not change it here.
