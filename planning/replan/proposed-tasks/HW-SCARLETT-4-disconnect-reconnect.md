# Task (PROPOSED — not queued; manager places after reviewing HW-SCARLETT-TEST-PLAN)

Status: proposed
Model: sonnet
Agents: claude, cursor
Id: HW-SCARLETT-4-disconnect-reconnect
Release: process / hardware QA (proposal)
Lane: A or B (harness + any small status wiring; UI notice may already be 3462ic1)
Size: medium
Depends: HW-SCARLETT-2-wasapi-automated; owner manual steps M4–M6 (or manager-approved A8)
Owns: planning/app/checks (real-device disconnect assertions), docs/benchmarks, planning/reports; product Owns only if a proven real-device failure needs a minimal fix (separate follow-up preferred)
Must-not-touch: drivers/firmware; stable data; ASIO distribution
Tests: hw.ps1 check with --real-device; QUIET; quote harness lines

# Goal
Prove USB disconnect/reconnect on Scarlett Solo: mid-playback and mid-record — **no crash, no hang**, recording kept up to unplug, recovery or clear message, open usable within **≤ 5 s** after replug (proposal). Also sleep/resume once idle and once playing. Optional automated PnP disable/enable **only if** manager sets `A8-approved: yes` on this file before run.

## Checkpoints
1. QUIET; document whether A8 is approved (default **no** → physical unplug only via owner session). Done when: decision line in report.
2. Mid-playback unplug/replug with assertions (crash-free, recovery timing). Done when: PASS/FAIL quoted.
3. Mid-record unplug/replug + file integrity up to unplug. Done when: duration/hash evidence.
4. Sleep/resume cases. Done when: rows logged.
5. If A8 approved: Disable-PnpDevice/Enable-PnpDevice (or pnputil) on Solo instance only; reversible; same assertions. Done when: PASS/FAIL or "A8 not approved — skipped".
6. End QUIET; report. UI disconnect notice tracked with 3462ic1 if still open — do not block engine bars on UI copy alone.

## Manager decisions already made (plan)
- Recovery ≤ 5 s and no-crash are proposed pass bars (manager may adjust).
- A8 flagged for approval; default manual USB.
- Never leave QUIET behind.
