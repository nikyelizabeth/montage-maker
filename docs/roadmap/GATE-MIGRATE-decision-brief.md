# G-MIGRATE decision brief: converting EXISTING projects/databases

Date: 2026-11-12. Agent: Claude. Task: GATE-MIGRATE (planning/CODEX-TASK.md).
Sources: [ARCHITECTURE-PROGRAMME](ARCHITECTURE-PROGRAMME.md) (M02, M03, M04 rows), [data-engine ADR](../adr/2026-11-06-arch-data-engine.md), [target architecture](ARCHITECTURE-TARGET-2026-11-06.md), [G-DATA brief](GATE-DATA-decision-brief.md).

## Verdict

**INCOMPLETE EVIDENCE. Converting existing projects/databases is NOT approved and NOT recommended.** **needs owner** — the dependent line (I01 for existing data, M04) stops until the owner records an explicit gate, scope and evidence approval naming G-MIGRATE. G-DATA approval, target-architecture approval or a feature flag is not that approval. G-DATA and G-MIGRATE are separate.

## Dependency evidence check (M04 depends on M01 and M03; M03 on M02 and T01)

| Dependency | Required evidence | Found in repo | Status |
|---|---|---|---|
| G-DATA owner decision | recorded owner approval | G-DATA brief says incomplete evidence, needs owner; no approval recorded | NOT APPROVED |
| M02 copy-only converter, manifest/verifier, interrupted-write recovery | implementation + tests | only draft `planning/roadmap/drafts/1.6.13/3774-ARCH-M02.md`; no code | NOT DONE |
| M03 protected/hidden/decoy migration restore + rollback drills | drill results | only draft `3775-ARCH-M03.md` | NOT DONE |
| T01 S1/S2/S3 fixtures + encrypted restore lab | fixtures, kill/restore/rollback results | only draft `3776-ARCH-T01.md` | NOT DONE |

M02's own upstream (E01, F04, F05) is also unrun (see G-DATA brief). No evidence was fabricated.

## Brief sections

1. **Current baseline.** Existing projects are one object sealed in a project-key MMENC2 envelope (`src/main/projectFile.ts`), written via `src/main/atomic.ts`/`projects.ts`; no SQLite/SQLCipher in source. Open/save/size numbers on real-sized projects: **not recorded**.
2. **Demonstrated limitation of converting-worthy data.** None demonstrated. No measurement shows existing project files failing a requirement that conversion would fix. **Unavailable.**
3. **Measured benefit.** None. **Unavailable.**
4. **Reproducible commands/fixtures/hardware.** None exist. T01 must supply S1–S3 fixtures; M02/M03 must run on the same machine as the baseline.
5. **Correctness/performance/resource results.** None. Required: byte-for-byte source untouched after conversion, converted-vs-source semantic equality (ids, undo history, media references), verifier catches truncation/corruption, interrupted-write recovery at every step, open/save latency and peak memory vs baseline, disk overhead of the copy plus backup. Thresholds must come from measured budgets.
6. **S1–S3 security/recovery evidence.** None. Unproven: S1 (no cross-profile equality oracle), S2 (AI outputs and provenance durable), S3 (large montage, encrypted Libraries, hidden/decoy profiles, incomplete recordings; kill/restore/rollback). Hidden profiles must never appear in any migration listing, count or log (owner 2026-11-10); protected media and derivatives never on disk unencrypted.
7. **Migration/rollback.** Design only (ADR): copy-only, never in-place; source manifest and checksums; encrypted pre-migration backup verified before the first write; converted copy opens read-only until verified; rollback routes back to the untouched original; no auto-downgrade; older app builds must still open originals (dev builds must not silently break stable data). Tested: nothing.
8. **Remaining risks.** Key loss or wrong-key conversion, disk-full mid-copy, concurrent app instances, partial conversions, decoy/hidden profile leakage via manifests/logs, users on stable builds opening converted data, backup retention of plaintext, SQLCipher licence/notice review, no way to prove fidelity for projects larger than the fixtures.
9. **Bounded recommended scope (conditional, for the owner after evidence exists).** If M02/M03/T01 pass and G-DATA is approved: opt-in conversion of one project at a time, user-initiated, copy-only with verified backup, original kept indefinitely, disposable/isolated dev profile first, no bulk or automatic conversion, no removal of current readers or writers. Until then: **do not convert**; keep the status quo.

## What the owner needs to do

Nothing now. After 1.6.13 runs the experiments and G-DATA is decided, this brief is refreshed with M02/M03/T01 results and re-submitted. Conversion needs an explicit recorded owner decision naming gate G-MIGRATE, the scope above and the evidence reviewed.

## Not done by this task

No production writes, default switches, project conversion, fallback removal, purchases or releases. No code changed.
