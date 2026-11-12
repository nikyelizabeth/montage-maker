# Report: PLAN-1.6.13-expand

**Agent:** cursor  
**Lane:** C (docs/planning only)  
**Date:** 2026-11-10  
**Result:** done  
**Commits:** c996c7be + 6bc59608 + 0690b52e

## What / why

Expanded RELEASE-MAP milestone **1.6.13 AI foundation** into concrete proposed build tasks under `planning/replan/proposed-tasks/1.6.13/` for the manager to place. No queue mutation, no product code, no RELEASE-MAP edit (outside Owns).

Refreshed against `planning/roadmap/drafts/1.6.13/` (82 draft tasks; validation-output.txt already PASS on headers/coverage/source hashes) rather than starting from zero. Converted each draft into **house task format** with Start-NOW, Cursor-suitable, Agents, Requested, Slice, Preservation, narrowed Owns hints, and binding commit/licence rules.

## Code audit (read-only; what already exists)

| Layer | Evidence | Task implication |
|---|---|---|
| Model manager D1a | `src/shared/models.ts`, `src/main/models/download.ts`, `manager.ts`; CHECKLIST D1a [x] | AE-manifest/download **extend** pins/size/licence fields |
| Local runtime L1 | `src/main/ai/llamaServer.ts` | LA-discovery uses L1 lifecycle; no second runtime manager |
| Cloud L7 | `src/shared/assistant/cloud.ts` (openai-compatible + anthropic), `src/main/ai/cloud.ts` sealed cloud.bin | AI-P multi-provider + BYOK extends sealed path; Gemini new; DeepSeek via OpenAI-format |
| ONNX WASM | `src/main/index/ortRuntime.ts` | AI-worker/backends extend utilityProcess path |
| Library analysis | `src/main/library/analyse.ts`, indexer, embedder, suggestions, vectors | analysis-cache / SF-4 / SP-1 extend — not rewrite |
| Music analysis keys | `src/shared/music/analysis.ts` `analysisCacheKey` / protected storage | MU-5/MU-8 + shared cache register analysers |
| Assistant ops | L2–L7 + AI-ONECHAT CHECKLIST [x] | No second chat; helpers use ops/approval/undo |

No unit/build/harness run (Lane C forbids). No pass claimed beyond draft validation file already on disk and file-count checks from this session.

## Cursor decisions

1. **RELEASE-MAP 1.6.13 = AI foundation wins** over PLAN-1.6.12-expand’s provisional Combined label `1.6.13 (split)`. Manager renumbers Combined; acceptance preserved in that pack.
2. **Six-way split** R13a…R13f so each shippable slice stays small; draft numbers 3701–3799 kept for traceability; manager clones gates per slice when activating.
3. **Start-NOW unlockers:** PQ8-refresh, AI-audit, AI-registry, AE-manifest, analysis-cache, EN3/EN6/debt/budgets/QB/ARCH briefs/UX4/PL1-cli design.
4. **Licence:** no GPL in product builds; weights+code licences separate; unreviewed not bundled; no purchases; BYOK only.
5. **Document AI** requires `docs-AI-bridge` before DC/ST/DO helpers; no new Documents engine / G-DOCS bypass.
6. **ARCH M01/M04** are briefs only — production migration unscheduled.

## Deliverables

| Path | Role |
|---|---|
| `planning/replan/proposed-tasks/1.6.13/00-INDEX.md` | Split map, Start-NOW, unlock order, dedupe, coverage |
| `01-R13a-providers/` (10) | PQ-8, audit, AI-P, LA-* |
| `02-R13b-enhance/` (14) | AE-1..6, AI-SR worker/backends/calibration |
| `03-R13c-analysis-search/` (13) | cache, NF-3, SF-4, CX-1/8, UX-4, SP-1, PW-9 |
| `04-R13d-music-docs/` (13) | MU-8/5, docs bridge, DC/ST/DO, SW-3 |
| `05-R13e-platform/` (14) | EN/PL/debt/PQ/HD/QB |
| `06-R13f-arch-briefs/` (14) | ARCH programme checkpoints/briefs |
| `gates/` (4) | REVIEW / QA / prep / R-release family stubs |
| `90-DEFERRED-OR-LATER.md` | Routing/AE-advanced/takes/gates/licence blocks |
| This report | Evidence |

**File count:** 84 markdown files under `proposed-tasks/1.6.13/` (82 tasks + INDEX + deferred).

## Lane / Cursor suitability (summary)

| Suitable for Cursor / Lane B | Lane A only |
|---|---|
| AI-registry, AE-manifest, provider/LA UI, NF3-apply, SF4-search, MU8-insert, AE-inspector/batch/estimates, SW3-credits, SP1-grouping/budgets, PQ3/4/7, HD2, QB, EN1/flags debt, ARCH docs/briefs | PQ8 (deps), AI-audit, credentials/endpoints (security), worker/backends/GPU, AE still/video/export, MU analyse/layer (native/RT), docs-AI-bridge + STT/TTS, REVIEW/QA/prep/release |

## Inventory coverage

100% of CSV rows listed in drafts `coverage.json` / INDEX table for the AI-foundation milestone (CX-1/8, ST-12, DC-5/11, SF-4, MU-5/8, NF-3, AE-1..6, LA-1..3, MP-4, AI-P, AI-SR, HW-1, DO-6/7/11, SW-3, SP-1/3, PW-9) plus PQ/HD/QB/EN/PL/ARCH scaffolding required by addenda. AI routing explicitly deferred.

## Tests

None (planning task). Lane C forbids builds/npm test/qa:ui/native/GPU.  
Verified this session: 82 task files written into 6 slice folders + gates; INDEX + deferred present (Get-ChildItem count 84 md). Drafts’ prior `validation-output.txt` records PASS 82 unique drafts / 23 inventory rows / 33 source hashes (not re-run).

## Not done / manager follow-ups

- Place Start-NOW tasks into queue-c / queue-b / queue with Owns narrowed at activation.
- Renumber PLAN-1.6.12-expand Combined away from `1.6.13` label; assign per-slice gate numbers when splitting ships.
- Do not promote drafts/ folder directly — use this proposed-tasks pack.
- At activation: refresh readiness doc constraints; run real code audit inside AI-audit task.

## Readiness check (Track B / FOUNDATIONS)

Two-engine architecture unchanged. Extend existing AI/library surfaces. FC1/FC4 remain Depends for protected analysis. No new engine authorised. G-DATA/G-MIGRATE/G-MEDIA/G-GPU production work stays behind briefs + explicit approval.

## Entry dirty (not committed)

Shared worktree noise on entry (lane A planning/src/docs help shots, queue deletes, etc.). Listed for log only; **not** included in this commit.

## Agent

Agent: cursor  
Result: done



