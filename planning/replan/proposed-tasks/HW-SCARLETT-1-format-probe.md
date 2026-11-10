# Task (PROPOSED — not queued; manager places after reviewing HW-SCARLETT-TEST-PLAN)

Status: proposed
Model: sonnet
Agents: claude, cursor
Id: HW-SCARLETT-1-format-probe
Release: process / hardware QA (proposal)
Lane: B
Size: medium
Depends: HW-scarlett-2i2-inventory (done); plan planning/reports/HW-SCARLETT-TEST-PLAN.md
Owns: native/audio-service (probe harness or mm device-query only as needed), docs/hardware/scarlett-2i2.md (fill measured rows), docs/hardware/QA-MATRIX.md (Scarlett rates/buffers), docs/benchmarks (one probe row), planning/reports
Must-not-touch: RtEngine render path “fixes” for synthetic scores; drivers/firmware/Focusrite Control settings; ASIO SDK commit; stable data; queue promotion
Tests: npm run typecheck; relevant native/probe test; QUIET pre/during checks recorded

# Goal
Fill inventory gaps for the **Scarlett Solo 3rd gen (PID 8211)**: WASAPI shared mix format, exclusive IsFormatSupported at 44.1/48/88.2/96/(176.4/192 if offered) × 16/24/32-bit, device period min/default/max, and every buffer size the engine can open. Do not change device settings. Re-check driver/Control versions at start.

## Checkpoints
1. QUIET on; LANE-B-IDLE; process+GPU pre-check PASS; `hw.ps1 devices` snapshot matches Solo PID 8211 / driver from inventory (or record drift). Done when: run log quotes versions.
2. Probe WASAPI shared + exclusive formats/periods/buffers; write results into docs/hardware/scarlett-2i2.md (replace “not measured yet”). Done when: every rate/bit-depth cell is supported|unsupported with evidence.
3. Update QA-MATRIX Scarlett row; append benchmarks probe row; end QUIET (move to _to_delete). Done when: matrix no longer says rates/buffers unknown for WASAPI.

## Manager decisions already made (plan)
- Device under test is Solo, not 2i2, unless owner adds a 2i2.
- Real-device results decide; no engine change from this probe alone.
- Contaminated runs INVALID.
