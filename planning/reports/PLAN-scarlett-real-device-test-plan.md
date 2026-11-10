# PLAN-scarlett-real-device-test-plan
Agent: cursor  
Result: done  
Commits: ac7c4a37 + 2ece681f  
Lane: C (planning/docs only — no builds, npm test, qa:ui, native, or GPU)

## What / why
Wrote the real-device test plan for the proprietary audio engine against the owner’s Focusrite. Manager 2026-11-10: DUT is **3rd gen Scarlett Solo (PID 8211)**, not 2i2 — plan uses Solo I/O (mic + line/inst). Inventory gaps (WASAPI formats/periods, ASIO buffers) marked **from inventory**. Proposed seven build/harness tasks for the manager to schedule; ASIO matrix depends on **3513**.

## Deliverables
| Path | Role |
|---|---|
| `planning/reports/HW-SCARLETT-TEST-PLAN.md` | Full plan: Solo snapshot, pass bars, QUIET, auto vs manual batch, matrix, disconnect, evidence |
| `planning/replan/proposed-tasks/HW-SCARLETT-1-format-probe.md` | WASAPI format/period probe |
| `planning/replan/proposed-tasks/HW-SCARLETT-2-wasapi-automated.md` | WASAPI shared+exclusive automated suite |
| `planning/replan/proposed-tasks/HW-SCARLETT-3-loopback-latency-bitexact.md` | Loopback latency + 1 h bit-exact |
| `planning/replan/proposed-tasks/HW-SCARLETT-4-disconnect-reconnect.md` | Unplug/replug + optional A8 PnP |
| `planning/replan/proposed-tasks/HW-SCARLETT-5-soaks-1h-8h.md` | Overnight soaks |
| `planning/replan/proposed-tasks/HW-SCARLETT-6-asio-matrix.md` | ASIO matrix (Depends: 3513) |
| `planning/replan/proposed-tasks/HW-SCARLETT-7-owner-manual-batch.md` | One owner session M1–M8 |

## Decisions (Codex / planner)
1. QA device = Solo PID 8211 until owner names a 2i2.
2. A8 PnP unplug substitute default **off** until manager/owner yes on HW-SCARLETT-4/M7.
3. QUIET GPU util proposal **&lt; 15 %**.
4. No product/queue/native edits (Lane C Owns).

## Checks
Lane C: no npm/native/GPU. File presence:

```
HW-SCARLETT-TEST-PLAN.md                    11817
HW-SCARLETT-1-format-probe.md                1952
HW-SCARLETT-2-wasapi-automated.md            2020
HW-SCARLETT-3-loopback-latency-bitexact.md   1870
HW-SCARLETT-4-disconnect-reconnect.md        2044
HW-SCARLETT-5-soaks-1h-8h.md                 1833
HW-SCARLETT-6-asio-matrix.md                 2031
HW-SCARLETT-7-owner-manual-batch.md          2096
```

## Follow-ups
Manager: place HW-SCARLETT-1…7 from `planning/replan/proposed-tasks/` when ready; do not treat as queued. Owner: optional confirm if a 2i2 also exists (plan already Solo-first).

## Entry dirty note
Shared planning junction showed unrelated tracked noise on entry — not committed.
