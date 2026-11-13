# G-DATA decision brief: adopting the data engine for NEW data

Date: 2026-11-12. Agent: Claude. Task: GATE-DATA (planning/CODEX-TASK.md).
Sources: [ARCHITECTURE-PROGRAMME](ARCHITECTURE-PROGRAMME.md) (M01 row), [data-engine ADR](../adr/2026-11-06-arch-data-engine.md), [target architecture](ARCHITECTURE-TARGET-2026-11-06.md).

## Verdict

**INCOMPLETE EVIDENCE. Adoption is NOT approved and NOT recommended yet.** **needs owner** — this dependent line (I01 data adoption slices) stops until the owner records an explicit gate, scope and evidence approval. A target-architecture approval or a feature flag is not that approval. G-DATA and G-MIGRATE are separate; nothing here authorizes converting existing projects.

## Dependency evidence check (M01 depends on E01, F04, F05, T01)

| Dependency | Required evidence | Found in repo | Status |
|---|---|---|---|
| E01 SQLCipher / operation replay / variation feasibility | experiment report, fixtures, measurements | only a draft task, `planning/roadmap/drafts/1.6.13/3772-ARCH-E01.md`; no report, no code, no SQLCipher dependency | NOT DONE |
| F04 shadow transactions/snapshots on disposable fixtures | implementation + tests | only a draft, `3770-ARCH-F04.md` | NOT DONE |
| F05 scoped blob/index adapter on existing encryption contracts | implementation + tests | only a draft, `3771-ARCH-F05.md` | NOT DONE |
| T01 S1/S2/S3 realistic fixtures + encrypted restore lab | fixtures, kill/restore/rollback results | only a draft, `3776-ARCH-T01.md` | NOT DONE |

Only D01 (source audit, `planning/reports/ARCH-D01.md`) and the ADR exist. The four drafts are scheduled for 1.6.13 and have not run. No evidence was fabricated.

## Brief sections

1. **Current baseline.** Per the ADR source audit: `src/main/projectFile.ts` seals one project object in a project-key MMENC2 envelope; `src/main/atomic.ts`, `projects.ts` and Library stores handle persistence; no SQLCipher/SQLite exists in the searched source. Baseline open/save/query latency and memory numbers: **not recorded** (no benchmark was run).
2. **Demonstrated limitation of today's path.** Not demonstrated by measurement. The ADR names target needs (universal operation log, variation persistence) but no fixture shows today's store failing them. **Unavailable.**
3. **Measured benefit.** None. **Unavailable** until E01 runs.
4. **Reproducible commands / fixtures / hardware.** None exist. T01 must supply the S1–S3 fixtures; hardware for the comparison must be the same machine as the baseline.
5. **Correctness / performance / resource results.** None. Required by the ADR: all-or-nothing + undo, stable ids, variation overrides, unknown/newer-version refusal, interrupted-write recovery, open/save/query/replay latency and memory vs baseline. Thresholds come from measured budgets, not invented here.
6. **S1–S3 security/recovery evidence.** None. S1 (per-profile keyed blob ids, no cross-profile equality oracle), S2 (actual AI outputs + provenance durable), S3 (large montage, encrypted Libraries, hidden/decoy, incomplete recordings, kill/restore/rollback) are all unproven. Known gap: SQLCipher protects the database, not blobs, temp files, index exports or backups (F05 is meant to cover these).
7. **Migration / rollback.** Design only (ADR): writes stay on the existing path until G-DATA; dual-read only when each format is independently validated; copies with source manifest, checksums and encrypted pre-migration backups; never in-place conversion; roll back routing only to a compatible reader; never auto-downgrade. Untested (M02/M03 are later and fixture-only until G-MIGRATE).
8. **Remaining risks.** Key loss, disk-full, concurrency, graph cycles, partial migrations, collaboration conflict handling, blob/temp/backup leakage, a new dependency (SQLCipher) needing licence and notice review in docs/DEPENDENCIES.md, and protected-media rules (nothing derived from protected media on disk unencrypted).
9. **Bounded recommended scope (conditional, for the owner after evidence exists).** If E01/F04/F05/T01 pass: new projects only, behind a flag, one vertical slice, existing path remains the default and the fallback, dual-read only, no conversion, no removal of current readers. Until then: **do not adopt**; keep the status quo.

## What the owner needs to do

Nothing now. Once 1.6.13 runs E01, F04, F05 and T01, this brief is refreshed with their results and re-submitted. Adoption needs an explicit recorded owner decision naming gate G-DATA, the scope above and the evidence reviewed.

## Not done by this task

No production writes, default switches, project conversion, fallback removal, purchases or releases. No code changed.
