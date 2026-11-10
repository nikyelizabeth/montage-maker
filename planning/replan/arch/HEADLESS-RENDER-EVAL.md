# Headless render eval (FC6) — save → reopen → render proof

**Id:** FC6-headless-render-eval  
**Date:** 2026-11-10  
**Agent:** cursor (Lane C)  
**Status:** Decision recorded — **defer implementation**  
**Stage 1:** Non-blocking candidate (FOUNDATIONS-PLAN §1.6 / O-10). Eval does **not** expand private critical path. Building early **would**.

Evidence sources (read-only): `planning/replan/FOUNDATIONS-PLAN.md`, `planning/reports/ARCH-platform-readiness-assessment.md` (3514q), `planning/adr/ADR-002-platform-boundaries.md`, `docs/adr/2026-11-06-arch-headless.md`. Path cites below from current `src/main/*` (research only; no product edits).

---

## 1. Inventory — what blocks headless today

3514q: Headless item **#4 = PLANNED**; **R4** export/project stuck in Electron main (`main/render.ts`, `jobs.ts`, `projects.ts`); proof **(b)** = save → reopen → independent-process render + A/V check, after Combined. Honest today: video export + project service share Electron main with UI — not separate fault domains. Headless path “blocked today by lack of UI-free project+render runner.”

| Blocker | Path(s) | Coupling evidence | Headless impact |
|---|---|---|---|
| Video export pipeline in main | `src/main/render.ts` (`renderBatch`, `checkInputs`, …) | No direct `electron` import, but pulls `./storage` → `renderCacheDir`, `./privateRender`, `./work`, `./ffmpeg`, `./hardware`, `./scheduler` | Cannot invoke export without main-process graph + app userData layout |
| Job queue + progress UI | `src/main/jobs.ts` (`initJobs`, `addRenderJob`, `notifyJobs`, `loadJobs`) | Imports `renderBatch`/`checkInputs` from `./render`; persists via `readAppJson`/`writeAppJson` (`./storage`); gated by `./security` lock; `initJobs(notify, …)` injected from `src/main/index.ts` as `broadcast('jobs:changed', …)` | Queue is Electron-main + renderer notify; no CLI/batch driver |
| Project open/save/protect | `src/main/projects.ts` (`readProject`, protect/unlock/session APIs) | `./storage` project files + `./keyring` + `./projectFile` envelopes; session via app JSON; IPC orchestration in `index.ts` (`openProjectFile`, `project:loaded`) | No UI-free open/save runner; unlock/keyring lifetime is app-session shaped |
| Electron userData root | `src/main/storage.ts` | `import { app } from 'electron'`; `userDir = () => app.getPath('userData')` | Transitive hard block: jobs JSON, project helpers, render cache all need `app` ready |
| Sole app orchestration | `src/main/index.ts` | Wires `initJobs` + `broadcast('jobs:changed')`, `addRenderJob`, project IPC (`openProjectFile` / lock) | No alternate entry for save→reopen→render without BrowserWindow/IPC |
| Preview (out of scope but related) | `src/renderer/src/preview/*` | 3514q: “Not headless” | Offline proof must not depend on preview; export path only |
| Target ADR (paper) | `docs/adr/2026-11-06-arch-headless.md` | Status **TARGET**; public CLI **PLANNED**; same project/ops/security/engines; capability refuse-before-write | Confirms design intent; does not remove main coupling |
| Runtime boundary (paper) | `planning/adr/ADR-002-platform-boundaries.md` | Montage Runtime = Core + Fabric **without** Electron/renderer/studio; CIR/headless = CONTRACTS ONLY until Combined e2e | Full extract is Foundations later, not Stage 1 |

**Done criterion (checkpoint 1):** table cites concrete paths — satisfied.

---

## 2. Cost estimate (person-weeks)

| Option | Scope | Est. effort | Notes |
|---|---|---|---|
| **A. Adapter-only proof** | Thin Node/Electron-main harness: unlock fixture profile → `readProject` → `addRenderJob`/`renderBatch` → reopen file → A/V probe; **no** production CLI; **no** cutover; keep existing main paths | **1.5–2.5 pw** | Still needs Electron `app` ready (storage). Security/keyring/protected fixtures add risk. Does **not** deliver Runtime extract or fault-domain split. |
| **B. Full Runtime extract** | Move open/save/render/jobs behind UI-free adapters; separate process; capability contracts per headless ADR; production-ready path | **6–10+ pw** (multi-stage) | Matches FOUNDATIONS **S5** (+ S4 persistence precursors). Licensing Qs already in LEGAL packet. Expands private critical path if started early. |

Uncertainty: +0.5–1 pw on A if Combined Music Video export fixtures are still unstable; B grows if CIR/compiler work (S3) is pulled in.

---

## 3. Benefit scores

| Benefit | Score | Reason |
|---|---|---|
| CI without UI | **Med** | Adapter proof could run export on CI agents without qa:ui, but still needs Electron + FFmpeg + fixtures; does not replace journey/UI gates. Full Runtime would raise this toward High later. |
| Fault isolation | **Low** (today / early build) | 3514q: export/project share main with UI. Adapter-only proof **does not** kill-render-while-music-stays-open. Isolation arrives with S4 worker snapshots + S5 process split. |
| Combined regression | **Low–Med** | Combined reliability needs **3462i / Music Video e2e first** (3514q gate). Headless proof (b) is after Combined green; early headless does not substitute for Combined UI journey and can false-fail on unproven sync/export. |

Net: CI win is real but modest; isolation and Combined value accrue **after** Combined green and persistence/Runtime stages — not before Stage 1 exit.

---

## 4. Decision

**Defer implementation** (default safest; matches FOUNDATIONS-PLAN §1.6 and manager decisions).

| Field | Value |
|---|---|
| **Decision** | **defer implementation** |
| **Why** | Cost of A does not beat Low fault-isolation + Combined-depends-first; B expands critical path; Stage 1 exit only needs this recorded decision |
| **Critical-path if built now** | **Would expand** private critical path (must be stated before any promote of a build task) |
| **Stage 1 exit** | Unblocked — FC6 eval complete; headless production path **not** required (FOUNDATIONS-PLAN §2) |
| **Depends before any future build** | Combined / Music Video e2e green (3462i); Stage 1 FC1–FC5 as applicable; prefer S3 proofs before S4/S5 extract |
| **Production cutover** | None in this task; none recommended until S5 + measured wins |

---

## 5. Earliest revisit stage (defer path)

Per FOUNDATIONS-PLAN §3:

| Stage | Relevance |
|---|---|
| **S4** Transactional project service | Precursor only: “headless worker snapshot reads”; failure isolation for render kill |
| **S5** Runtime extract (optional) | **Earliest stage for proof (b) build** — “Thin Runtime adapters for open/save/render/jobs; headless proof (b) **if FC6 said go**” |

**Earliest stage to implement the save→reopen→render proof:** **S5** (after S4 + measured wins).  
Do **not** queue a build task from this eval. Re-open only if CI/fault-isolation evidence after Combined green shows adapter win ≥ ~2 pw **and** manager explicitly accepts critical-path expansion.

No follow-up proposed task written (defer path).

---

## Codex decision

**Defer.** Safest option preserving Stage 1 non-blocking stance; avoids expanding private critical path; aligns ADR-002 “CONTRACTS ONLY → Foundations” and 3514q “prove with Combined first.”
