# 3715c1 HW: real round-trip ping for hardware inserts (owner-attended)

Agent: claude-opus
Result: done
Journey status: no journey stage changed (hardware evidence only; no product code changed).

Scarlett Solo 3rd gen, loopback Output R -> Input 2, QUIET + LANE-B-IDLE, no device/gain/driver changes.
- WASAPI exclusive 1152: ping 10/10 = 10127 samples (spread 0); real-time bounce null test 3/3 PASS (every click at lag 0, null -55.9 dB, PDC 10127).
- WASAPI shared 441 (app default): FAIL. Pings 6/10 and 9/10 found over two runs, values 9641/9994/9997/10085; within one playback the return jumps by 88/353/441 samples between clicks; null -2.4 dB; engine xruns 0.
Full report: planning/reports/R12b-hardware-inserts-ping.md. Tool: planning/app/checks/hw-insert-ping-scarlett.mjs (outside Owns, because hw.ps1 runs only planning/app/checks).
Follow-up: planning/queue/3715c1a-FIX-hw-insert-ping-shared-mode.md (repeat-and-agree ping, shared-mode warning, help, re-measure).
Manager: planning/QUIET contains FINISHED; move it to planning/_to_delete/.
Dirty paths on entry (not mine, not committed): see the report.
