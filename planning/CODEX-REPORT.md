# REVIEW-1.6.16
Journey status: no journey regression found in review. Burn-in (lane B 1.6.17 CE-burn-in, unflagged on develop) has a HIGH output bug.
Agent: claude-opus
Result: done (1 HIGH open, queued, not fixed: review task must not touch product code)
Full report: planning/reports/REVIEW-1.6.16.md

- Range 874d500b2..a61efc1b9: 88 source files. No native, vendor or dependency changes.
- Security checks pass:
  - exchange IPC: musicStudio-gated, dialogs run in main, strict validation
  - protected exchange: MMENC2, memory-only stems, no names on disk
  - package read hardening
  - RT audio untouched, key vault untouched
  - project format additive
  - automation exposure ok
  - patent A–E: assists are user-initiated
  - no licence or brand issues
- **H1 HIGH:** burn-in is misaligned on ranged/part exports (render.ts:2373-2379 + withCut :346). The timecode shows frame 2·f0+i, then freezes.
- 8 medium:
  - M1 Fit planner unbounded in main
  - M2 old analyses never re-detected
  - M3 tempo ignored after beat edits
  - M4 burn-in/modulation order differs between preview and export
  - M5 modulation keys uncapped
  - M6 burn-in renders one PNG per frame
  - M7 watermark position, preview and raw path
  - M8 preview reframe inferred from resolution
- 16 low.
- Fix task: planning/queue-hold/0200z1m-FIX-REVIEW-1.6.16-ml.md (Depends REVIEW-1.6.16).
- **Manager:** move it into queue before PREP-1.6.16. If H1 slips, hide burn-in for 1.6.16.
