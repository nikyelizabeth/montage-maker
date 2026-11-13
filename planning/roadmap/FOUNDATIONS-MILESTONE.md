# Foundations milestone (PLAN-foundations-milestone, was 3599f)

Agent: claude-opus · Date: 2026-11-12 · Status: **proposed — awaiting owner "yes" before any implementation task becomes ready**

Builds on, does not replace: `planning/replan/FOUNDATIONS-PLAN.md` (Stage plan S1–S7, from 3514q + 3514r).
Inputs: `planning/reports/ARCH-platform-readiness-assessment.md` (3514q), `planning/reports/ARCH-audio-engine-ownership-review.md` (3514r), OWNER-DECISIONS-2026-11-09-REVISED.md (Foundations restored, scheduled by readiness), OWNER-DECISIONS-2026-11-09-SPEED.md (bounded, no speculative platform work).

Scope rule: only items 3514q rated **ADOPT NOW** or **CONTRACTS ONLY**. DEFER/REJECT items stay in FOUNDATIONS-PLAN §3 (S5 runtime extract, S7 platform extras, USD, big-bang Core rewrite, Tracktion, in-process plugin host). Real-time audio boundaries: untouched except to strengthen them (ADR-003 KEEP).

Shape of every task: **verify → fix proven deficiencies → prove (acceptance tests, reference production 3462i, failure injection) → no regression vs baselines.**

## 1. Where Stage 1 (Foundations Core) stands — evidence

| Item | Task | Result | Evidence | Open |
|---|---|---|---|---|
| Project compatibility | FC1 | done (lane B, 3345945f 90dac041 83d6e524) | `reports/FC1-project-compatibility.md`; `test/foundations/projectCompatibility.test.ts` | **FC1a**: unknown top-level project fields are dropped by `normalizeProject` (test line 109 asserts the gap) |
| Crash-safe save + recovery (absorbs 3464) | FC2 → UX-never-lose-work / -b | done in parts (1184e11b, 12dfe30f, 8914fae1) | snapshots module, kill-during-save (real child process), kill-during-export tests | kill during record / encryption migration not yet listed as gate evidence |
| Time / sync contracts | FC3 | done (cursor) | `reports/FC3-sync-time-music-video.md` | formal module boundary = S2 |
| Asset / security integrity | FC4 | done (lane B) | `ASSET-SECURITY.md`; foundations 5/5, privateRender 7/7 | J1 `--protected` **untested** (needed QUIET) |
| Engine boundaries | FC5 | done (lane B) | `ENGINE-BOUNDARIES.md`; rtIsolation 5/5, ipcGuard 16/16 | `test:rt` **untested** (needed QUIET) |
| Headless render | FC6 | done (lane C) — decision: defer build, earliest S5 | `reports/FC6-headless-render-eval.md` | — |
| ADR-002 ownership list | — | PROPOSED, not accepted | `planning/adr/ADR-002-platform-boundaries.md` | manager acceptance (paper) |
| 3462i reference production | — | runs each release (QA-1.6.9c lists 3462ib/ic) | QA reports | — |

Stage 1 is therefore **not formally exited**: four evidence gaps remain (FC1a, J1 protected, test:rt under QUIET, ADR-002 paper acceptance + scorecard rows). They are closed by FS1z below; no new design is needed.

## 2. Milestone task list

| # | Proposed file | Stage | Class | Size / risk | Lane | Depends | Go/no-go gate |
|---|---|---|---|---|---|---|---|
| 1 | `replan/proposed-tasks/foundations/FS1z-stage1-exit-evidence.md` | S1 exit | ADOPT NOW (verify) | Small · High if FC1a wrong (data) | A | none | Stage 1 exit criteria 1–6 (FOUNDATIONS-PLAN §2) all have artifacts |
| 2 | `.../FS2a-time-contract-module.md` | S2 | CONTRACTS ONLY | Medium · Medium (sync) | A | FS1z | property tests green; no change to saved project shape; 3462i unchanged |
| 3 | `.../FS2b-atomic-cross-studio-op-groups.md` | S2 | ADOPT NOW (bounded) | Medium · Medium (undo) | A | FS1z | one undo step per cross-studio edit; undo/redo suites unchanged; no new TX engine |
| 4 | `.../FS2c-ai-validated-ops-governance.md` | S2 | CONTRACTS ONLY → lint fail | Small · Low | A | FS1z | boundary lint FAILS on direct project mutation outside command registry/typed ops |
| 5 | `.../FS2d-cir-v0-paper.md` | S2 | CONTRACTS ONLY (paper) | Small · Low | C (docs) | FS2a | written schema v0 + mapping of current preview/export interpretation; **no code** |

After S2 exit, S3 (composition + render graph contracts, coordinated with 3514n) and S4 (transactional project service, only if S3 proofs demand it) get their own task list from this file's §4 — written by the agent that closes FS2, presented the same way.

## 3. Per-task requirements (summary; full text in each proposed file)

Every task carries: size/risk estimate, compatibility adapter or incremental migration, rollback plan, acceptance tests, go/no-go gate.

- **FS1z** — adapter: keep unknown top-level fields in a passthrough bag written back on save (or open read-only if a field collides with a known key); rollback: revert commit, projects saved meanwhile still open in older builds because the bag is additive. Acceptance: golden `v4-unknown-music.json` retains `futureTopLevel` after open → save → reopen; J1 `--protected` PASS; `test:rt` PASS under QUIET (contaminated run = invalid, re-run); ADR-002 marked ACCEPTED (paper) by manager; scorecard Architecture/Quality-recovery rows list artifact paths.
- **FS2a** — adapter: new `src/shared/time/` contract module re-exports existing `timebase.ts`/`combinedAxis` functions; callers migrate file by file. Rollback: module is a facade, delete imports. Acceptance: round-trip property tests (samples↔ticks↔frames↔seconds within documented ε, rational frame rates, tempo-map changes move beat-anchored items only); existing timebase tests unchanged.
- **FS2b** — adapter: `beginGroup/endGroup` on the existing immer undo stack; a group that throws rolls back all its ops. Rollback: callers fall back to individual ops (current behaviour). Acceptance: Music Video edit touching music + video = one undo entry; failure injection mid-group leaves project unchanged; music/video undo suites green.
- **FS2c** — adapter: existing commands registry (`src/shared/commands.ts`) is the only allowed mutation entry for AI/automation; lint WARN → FAIL with allowlist that may only shrink. Rollback: lint level back to WARN. Acceptance: lint fails on a fixture violating the rule; current tree passes.
- **FS2d** — paper only; no rollback needed. Acceptance: manager review; every preview/export divergence found is listed with a test idea.

## 4. Later stages (not queued; listed so nothing is shelved)

| Stage | Trigger | Content (ADOPT/CONTRACTS only) |
|---|---|---|
| S3 | FS2a–d done + Combined green | CIR validate path; preview/export compilers share interpretation; reproducible execution manifests; colour/alpha/gain unit audit |
| S4 | S3 proofs show need | project-as-DB behind persistence contract; snapshot reads for workers; render-kill isolation (music stays open) |
| S6 | ADR-001 B0–B2 + S2 | shared timeline/asset-browser primitives (G3 gate); success metric: next studio mostly domain-only |
| S5, S7 | evidence / traction | DEFER (FOUNDATIONS-PLAN §3) |

## 5. Decisions (claude-opus, this task)

1. 3599f's "large milestone" is not re-planned from scratch: FOUNDATIONS-PLAN.md (manager-promoted, FC1–FC6 executed) already covers S1; this milestone closes S1 and plans S2 only. Reason: no repeated research (SPEED direction), never redo verified work.
2. Dependency "3514q reviewed by the owner" is treated as met: the owner approved the replan that consumed 3514q (22:50) and restored Foundations scheduling (22:57); the manager promoted FC1–FC6 from it.
3. Task files go to `planning/replan/proposed-tasks/foundations/`, **not** `queue/`: the task requires an owner "yes" before the first implementation task becomes ready, and CURRENT-RULES says planning tasks propose; the manager places them.
4. RELEASE-MAP: the Foundations row now points here; nothing renumbered.
5. FS2d assigned to lane C (docs-only) to keep lane A free.

## 6. Owner question (one, with recommendation)

Approve the milestone list in §2 (FS1z → FS2a/b/c → FS2d)? **Recommendation: yes** — FS1z first; it is small, closes real data-safety and RT evidence gaps, and changes no product behaviour except keeping unknown project fields.
