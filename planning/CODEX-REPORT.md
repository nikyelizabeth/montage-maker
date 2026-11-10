# CODEX-REPORT: NATIVE-rt-64frame-preemption-gaps

Agent: claude-opus
Result: done. Full text: planning/reports/NATIVE-rt-64frame-preemption-gaps.md

- Journey status: no journey stage touched (test-only soak instrumentation, docs).
- cp1: soak option `gaps` (allocation-free SOAKGAP recorder: CPU before/after, timer wake lateness, thread cycles across the longest spin step). Every > 2 ms gap is **wake-late**: the thread is blocked and dispatched 3-9 ms after its timer expires; never preempted while running.
- cp2 (quiet PC, 600 s @64): default 1 miss, `affinity=last` 59, `affinity=not0` 6; 0 overruns everywhere; engine <= 101 us.
- cp3: no variant clearly better; soak default unchanged. Verdict: cause outside the process (DPC/ISR); bar not reachable with a timer stand-in on this PC.
- cp4: untested: device offers only WASAPI exclusive 144..704 / shared 480.
- test:rt ALL PASSED, test:native 71/71, typecheck ok; full npm test not run (no TS/JS changed; manager wrap-up).
- Follow-up (1.6.10, after 3513): planning/queue/3513a-NATIVE-rt-64frame-asio-device-and-dpc-trace.md. Manager: delete planning/QUIET (move refused).
