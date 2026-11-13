# Task
Status: proposed
Model: haiku
Agents: cursor
Id: CAP-readiness
Release: 1.6.17 (split R17a)
Requested: 2026-11-10 (PLAN-1.6.17-expand; manager places)
Lane: C
Size: small
Depends: CAP-contract-audit
Owns: planning/reports readiness note for 1.6.17 activators; optional ARCHITECTURE-READINESS rows via report proposal (do not edit shared readiness file if contended)
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL/libobs in proprietary builds; no purchases; no second capture pipeline; no I06/G-CAPTURE self-approval
Tests: none (planning)
Start-NOW: yes
Cursor-suitable: yes
Architecture status: APPROVED IMPLEMENTATION (docs)
Slice: R17a
CSV/inventory: see 00-INDEX.md coverage table
Preservation: new hygiene/gap task for PLAN-1.6.17-expand; criteria from addenda / FOUNDATIONS / SPEED; extend existing systems only

# Goal
Track B / FOUNDATIONS readiness: extension points for capture-source model, writer manifest, platform capability matrix, measured budgets; no new engine.

## Checkpoints
1. Summarise E05/I06/F06/T03 + FC2 crash-safe recovery relationship vs this pack. Done when EXPERIMENT vs APPROVED vs PRODUCTION MIGRATION labelled.
2. Record Live Studio reuse prerequisites (source model, recorder/segments/recovery, indicator/Stop, protected-content guard) without building Live scenes/streaming. Done when activators note written.
3. Confirm no G-* self-approval. Done when deferred list matches 90-DEFERRED.

## Outcome (2026-11-10)

Executed from promoted `planning/CODEX-TASK-C.md`. Full ledger: **`planning/reports/CAP-readiness.md`**. INDEX § Readiness check updated. Labels: E05 EXPERIMENT; I06 PRODUCTION MIGRATION (blocked); F06/T03 APPROVED IMPLEMENTATION; FC2 Foundations Depends. Live reuse prerequisites recorded; 90-DEFERRED match verified; no G-* self-approval. This file stays **proposed** for archive/traceability; do not re-run unless symbols drift.
