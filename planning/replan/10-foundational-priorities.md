# 10 — Foundational architecture priorities (summary of 3514q; 3514r pending)

**Sources**:
- `planning/reports/ARCH-platform-readiness-assessment.md` (3514q, Cursor, done 2026-11-09)
- `planning/adr/ADR-002-platform-boundaries.md` (PROPOSED)
- ADR-001 (Accepted, unbuilt)

**3514r (audio engine ownership)** is the active lane-B task with no report yet. Its result plugs into row "Audio engine" below. This file does not redo either investigation.

## 1. 3514q verdict

The direction (Level-3 replayable production, Montage Core) is sound and partly seeded: one `Project` with music and video sub-models, SyncModel, out-of-process real-time audio, ipcGuard, and library asset ids. A shipped Core, Runtime or CIR does not exist. Its gate: **no large Foundations work until 3462i (Combined end-to-end) and J1 stage 5 are green.** 3462i has not been run.

## 2. Before 1.0 vs later (replan decision, aligned with 3514q)

| Concern | 3514q class | Needed for 1.0? | What exactly, before 1.0 |
|---|---|---|---|
| Core ownership list (ADR-002) | ADOPT NOW | **Yes (paper only)** | Accept ADR-002 as module ownership, then map it to CODEOWNERS (06). No code. |
| Self-describing commands (`shared/commands.ts`, about 196 definitions) | ADOPT NOW | **Yes** (already mostly there) | Every 1.0 user action is a registry command with an undo label. This is a prerequisite for safe AI operation later. |
| Project format stability, migrations, recovery | — (existing) | **Yes, critical** | Golden corpus. Never overwrite the only copy. Recovery suite (09 §6 row 8). Freeze the 1.0 project format at beta. |
| Cross-studio atomic edits (Music Video) | CONTRACTS ONLY (transactional project after Combined) | **Partly** | Only what 3462i proves is needed: a Combined edit that touches video and music must undo as one step. Use the existing immer stack with atomic groups, not a new transaction engine. |
| One time contract (samples, ticks, frames) | CONTRACTS ONLY | **Contract tests yes, refactor no** | Add conversion property tests across `music/timebase.ts`, montage seconds and `combinedAxis`. This catches drift in Music Video export. |
| Composition / CIR / render graph (3514n) | CONTRACTS ONLY | **No** | Keep preview/export parity tests (they already exist) as the guarantee. A CIR is post-1.0. |
| Capability backends / codec registry (3514d) | CONTRACTS ONLY | **Build-time codec profile only** | Needed for the legal path (public codec profile). The rest of the registry is post-1.0. |
| Plugin host boundary | (design spec) | **Only if VST3 is in 1.0** | Out-of-process host with crash isolation. Otherwise 1.1. |
| Audio engine ownership (JUCE vs own) — 3514r | pending | **No change before 1.0** | Do not replace a working engine before 1.0 (brief: avoid rewrites). Settle the JUCE licence tier (legal packet B5). |
| Headless execution / runtime SDK | DEFER (keep engine logic out of Electron in *new* code) | **No** | Rule only. |
| Distributed render, collaboration, marketplace, WASM components, third-party studios | DEFER | No | FUTURE-PLANS |
| USD as media format, big-bang Core rewrite | REJECT | — | — |
| Threading, timing, scheduling | (existing) | **RT invariants yes** | Keep the 128-frame guarantee. The 64-frame target is post-1.0. Job scheduler stays as is. |
| Asset dependencies, encryption, caching | (existing) | **Yes (as is)** | Media cache (3514k) only if benchmarks show wins. Post-1.0. |
| AI-operable workflows | CONTRACTS ONLY | No (assistant experimental) | AI acts only through registry commands with undo, audit and approval (owner rule). |
| Cross-platform hardware abstraction | — | No (Windows 1.0) | The macOS port milestone owns it. Keep `process.platform` branches contained. |

## 3. Foundations milestone placement (change from RELEASE-MAP)

RELEASE-MAP puts Foundations (PLAN 3599f) after 1.6.11, before 1.6.12 Combined. **Recommendation:**
- Do not run Foundations as a milestone before 1.0.
- Fold the three "yes" items above (time contract tests, atomic Combined undo, ADR-002 ownership) into M1/M3.
- Start the Foundations milestone after 1.0, using 1.0's journeys as its regression net.
- Bounded milestones (3514q's own "verify → fix → prove → no-regression" shape) with an owner-approved task list, as the 16:15 owner rule requires.

**Benefit**: 1.0 is not blocked on platform work. Foundations then starts from a proven product with a full regression net.
**Cost**: the next studio (Image) stays costly until Foundations lands.
**Risk**: post-1.0 refactors touch shipped formats. Mitigation: the format freeze plus the migration corpus.
**Impact on 1.0**: it removes one full milestone (about 4–8 weeks) from the path.
