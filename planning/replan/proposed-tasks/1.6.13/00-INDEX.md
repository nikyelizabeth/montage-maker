# Proposed tasks — RELEASE-MAP **1.6.13 AI foundation** (PLAN-1.6.13-expand)

**Status:** proposed (manager places; do not promote from this folder automatically)  
**Agent:** cursor · **Lane:** C · **Date:** 2026-11-10  
**Sources refreshed:** `planning/roadmap/drafts/1.6.13/` (82 validated drafts + coverage/source ledgers), RELEASE-MAP row 1.6.13, FOUNDATIONS-PLAN, OWNER-DECISIONS-SPEED, feature-inventory.csv AI-foundation cells, CHECKLIST AI indexing/assistant (D1a/L1/L7/Library analysis), live code audit (models manager, ortRuntime, cloud L7, library analyse/indexer/vectors, music analysisCacheKey)

## Cursor decisions (safe)

1. **RELEASE-MAP wins:** milestone **1.6.13 = AI foundation**. The PLAN-1.6.12-expand pack’s provisional label `1.6.13 (split)` for **Combined** conflicts with this name. Manager must **renumber Combined** (keep under 1.6.12 family or a non-1.6.13 checkpoint) before activation — do **not** drop Combined acceptance; do **not** edit RELEASE-MAP from this Owns.
2. **Apply small-release split** (owner preference ≤ ~8 feature tasks / early ship). Six slices below; each gets its own PQ-8 + REVIEW/QA/prep/R at activation if shipped separately. Draft numbers **3701–3799** preserved as Id prefixes for traceability.
3. **Extend, never fork:** D1a model manager (`shared/models.ts`, `main/models/*`), L1 llamaServer, L7 cloud adapters + sealed `cloud.bin`, Library analyse/indexer/embedder/suggestions (semantic + near-dup), `shared/music/analysis.ts` cache keys. Tasks add **missing** behaviour only.
4. **Out of scope here:** AI routing (1.6.25), AE-7..12, take-stack editor (captions), production G-DATA/G-MIGRATE/G-MEDIA/G-GPU cutovers (briefs only in R13f), GPL weights/runtimes without licence review, purchases.
5. **SPEED:** `Start-NOW: yes` = Depends already satisfied or docs/contracts only (version-independent). Prefer unlockers first (PQ8 → AI-audit → registry/manifest/analysis-cache/flags).
6. **Licence:** no GPL in proprietary builds; LGPL dynamic only; model **code** and **weights** licences reviewed separately; unreviewed weights not bundled; BYOK only; no bundled API keys.

## Split map (proposed Release labels after activation)

| Release label | Folder | Contents | Gate notes |
|---|---|---|---|
| **1.6.13** (R13a providers) | `01-R13a-providers/` | PQ-8, AI-audit, AI-P registry/credentials/endpoints/adapters/UI, LA-1..3 discovery/controls | Use `gates/` or clone gates with R13a Ids |
| **1.6.13b** (R13b enhance) | `02-R13b-enhance/` | AE-1..6 + AI-SR worker/backends/calibration + MP-4 inspector path | own gates at activation |
| **1.6.13c** (R13c analysis/search) | `03-R13c-analysis-search/` | Shared analysis cache, NF-3, SF-4, CX-1, UX-4, CX-8, SP-1 (dup/group/meta), PW-9 | own gates |
| **1.6.13d** (R13d music+docs AI) | `04-R13d-music-docs/` | MU-8, MU-5, docs-AI-bridge, DC-11, ST-12, DO-6/7/11, DC-5, SW-3 | own gates; G-DOCS for new editor — bridge only |
| **1.6.13e** (R13e platform) | `05-R13e-platform/` | EN-3/5/6, PL-1/2, MT debt, SP-1 budgets, PQ-3/4/7, HD-2, QB | often parallel / Start-NOW |
| **1.6.13f** (R13f arch briefs) | `06-R13f-arch-briefs/` | ARCH-D01..D05, F04/F05, E01/E02, M02/M03, T01, **M01/M04 briefs only** | never auto-approves production migration |
| Family gates (draft) | `gates/` | REVIEW / QA / prep / R-release for the AI-foundation family | manager clones per split |

## Start-NOW (version-independent)

| Id | Why NOW | Lane / Cursor |
|---|---|---|
| PQ8-refresh | Unlocks clean dep baseline for every AI slice | A · Cursor: no |
| AI-audit | Maps CSV/source lines → symbols; prevents duplicate engines | A · Cursor: no (needs code read; report can be C-assisted) |
| AI-registry | Pure registry types; no network until endpoints | B/Cursor · yes |
| AE-manifest | Extends existing models.ts fields; unlocks AE download/upscale | B/Cursor · yes |
| analysis-cache | Extends existing Library/music analysis keys; unlocks NF/SF/CX/SP/PW/MU | A (core) · Start-NOW after audit |
| EN6-flags | Offline flag registry for experimental AI paths | A · Cursor: no (security-adjacent) |
| EN3-policy | Versioning policy doc/contract only | A |
| EN1-debt / flags-debt | Docs debt/flags ratchet | B/Cursor · yes |
| SP1-budgets | budgets.json targets from existing Library scale work | B/Cursor · yes |
| QB-benchmark | Evidence pack from existing fixtures | B/Cursor · yes |
| ARCH-D01 / ARCH-M01-brief / ARCH-M04-brief | Contracts/briefs only | B/Cursor · yes |
| UX4-palette | Ctrl K already exists; polish/shortcut discoverability | B/Cursor · yes |
| PL1-cli | Small validate/export/QC CLI design can start after ops audit | A |

**Do not start NOW:** AI-credentials (keyring/security), AI-endpoints (SSRF), AI-worker/backends (GPU/native), AE-video, MU RT insertion, document helpers before docs-AI-bridge proof, any ARCH-E/M production adoption.

## Unlock priority (largest fan-out first)

1. PQ8-refresh → AI-audit  
2. AI-registry → AI-credentials → AI-endpoints → adapters/UI + LA-discovery  
3. AE-manifest → AE-download → AI-worker-design → CPU → backends/calibration → AE-still…  
4. analysis-cache → NF3-detect → SF4-index → CX1-search → SP1/PW9  
5. docs-AI-bridge → ST12/DC11/DO*/DC5  
6. EN6-flags + SP1-budgets + PQ4/PQ3 in parallel with feature slices  

## Dedupe ledger

| Existing | Relationship |
|---|---|
| CHECKLIST D1a / `shared/models.ts` / `main/models/*` | **Canonical** model manager — AE-manifest/download extend only |
| L1 `llamaServer.ts` + L7 `cloud.ts` / `shared/assistant/cloud.ts` | **Canonical** local runtime + OpenAI/Anthropic adapters — LA/AI-P extend |
| Library `analyse`/`indexer`/`embedder`/`suggestions` + music `analysisCacheKey` | **Canonical** analysis cache — 3725 registers new analysers |
| PLAN-1.6.12-expand `03-R13-combined/` | **Different milestone name collision** — Combined must be renumbered; not AI foundation |
| FIL-* / HW-SCARLETT-* / FC1–FC5 / DAW-GAP-* | Out of scope; Depends where security/sync required |
| AI routing / AE-7..12 | Later releases; not scheduled here |

## Inventory coverage (100% of RELEASE-MAP 1.6.13 / CSV AI-foundation cells)

| Feature | Proposed Ids |
|---|---|
| CX-1 | CX1-search |
| CX-8 | CX8-modes |
| ST-12 | ST12-readaloud |
| DC-5 | DC5-helpers |
| DC-11 | DC11-dictation |
| SF-4 | SF4-index, SF4-search |
| MU-8 | MU8-analyse, MU8-insert |
| MU-5 | MU5-detect, MU5-layer |
| NF-3 | NF3-detect, NF3-apply |
| AE-1..6 | AE-manifest … AE-estimates |
| LA-1..3 | AI-endpoints, LA-discovery, LA-controls |
| MP-4 | AE-inspector |
| AI-P | AI-registry … AI-provider-ui |
| AI-SR | AI-backends, AI-calibration, AE-still |
| HW-1 | AE-manifest, AI-calibration, CX8-modes, PL2-resources |
| DO-6 / DO-7 / DO-11 | DO6-table-read, DO7-grammar, DO11-translation |
| SW-3 | SW3-records, SW3-credits |
| SP-1 | SP1-duplicates, SP1-grouping, SP1-metadata, SP1-budgets |
| SP-3 | AE-cache, AE-inspector |
| PW-9 | PW9-graph, PW9-moment |
| PQ-3/4/7, HD-2, QB, EN/PL/MT | R13e folder |
| ARCH programme (bounded) | R13f folder (briefs/fixtures; no silent migration) |

## File counts

| Path | Count |
|---|---|
| 01-R13a-providers | 10 |
| 02-R13b-enhance | 14 |
| 03-R13c-analysis-search | 13 |
| 04-R13d-music-docs | 13 |
| 05-R13e-platform | 14 |
| 06-R13f-arch-briefs | 14 |
| gates | 4 |
| **Total task md** | **82** (+ this INDEX + 90-DEFERRED) |

## Readiness check (Track B)

Existing FFmpeg video path and JUCE audio remain authoritative. Extend utilityProcess ONNX WASM + L1 lifecycle; no second manager/assistant/player/cache. AI worker needs written I02 security design review before integration. L7 protected-input refusal must not weaken. Document helpers require current document **operation bridge** proof; Documents core remains later — no G-DOCS bypass. FC1/FC4 security integrity remains a Depends for cache/index work touching protected media.
