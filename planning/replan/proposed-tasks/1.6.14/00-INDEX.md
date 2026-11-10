# Proposed tasks — RELEASE-MAP **1.6.14 Shared colour model** (PLAN-1.6.14-expand)

**Status:** proposed (manager places; do not promote from this folder automatically)  
**Agent:** cursor · **Lane:** C · **Date:** 2026-11-10  
**Sources refreshed:** `planning/roadmap/drafts/1.6.14/` (40 drafts + overview + source-acceptance/hashes), RELEASE-MAP row 1.6.14, FOUNDATIONS-PLAN, OWNER-DECISIONS-SPEED, feature-inventory.csv colour cells (K5/K6/C1–C4/CO-HDR/FMT-1/SF-11/12/15/PW-2), queue-hold originals, live code audit (VOR, colour/policy, hdr.ts, pasteAttributes, HEIC, no .cube/LUT/curves/scopes/OCIO)

## Cursor decisions (safe)

1. **RELEASE-MAP wins:** milestone **1.6.14 = Shared colour model** (+ lens, LUT export, RAW/HEIC). PLAN-1.6.12-expand’s provisional label `1.6.14 (was analysis/UX)` for **R14 analysis** conflicts with this name. Manager must **renumber analysis/UX** (keep under 1.6.12 family or a non-1.6.14 checkpoint) before activation — do **not** drop that acceptance; do **not** edit RELEASE-MAP from this Owns.
2. **Apply small-release split** (owner preference ≤ ~8 feature tasks / early ship). Six slices below; each gets its own PQ-8 + REVIEW/QA/prep/R at activation if shipped separately. Draft numbers **3805–3849** preserved as Id prefixes for traceability.
3. **Extend, never fork:** `shared/vor/*`, `shared/colour/policy.ts` (HDR_PREVIEW_ALLOWED=false), `main/hdr.ts` PQ/HLG + MaxCLL/MaxFALL helpers, `pasteAttributes` effects group, HEIC worker in `main/images.ts`, effect scopes/filters/`gradeGains`. Tasks add **missing** grading/LUT/scopes/match/lens/RAW/OCIO behaviour only.
4. **Out of scope here:** Dolby Vision (licence), 8K/32K delivery (later), Image Studio full (1.7.2+), Live Studio colour consumers (later), production G-GPU/G-MEDIA/G-DATA/G-MIGRATE cutovers, GPL/Lensfun static link, purchases.
5. **SPEED:** `Start-NOW: yes` = Depends already satisfied or docs/licence/contracts only (version-independent). Prefer unlockers first (PQ8 → audit → ICC/RAW licence → lens profile licence → debt/flags).
6. **Licence:** no GPL in proprietary builds; Lensfun **LGPL-3 dynamic + replaceable only** (+ CC BY-SA DB attribution) or own/user profiles; unreviewed RAW libs not bundled; OCIO/ACES via licence-clean path only; no purchases.
7. **Architecture deps:** E03 = EXPERIMENT (CPU then GPU evidence); I04/T02/T03 = APPROVED IMPLEMENTATION. Draft notes E06 (text evaluation before 1.6.15) blocks CO-model/viewer integration — manager reconciles order; do not pretend the gate passed. Compatible independent audits/experiments may start.

## Split map (proposed Release labels after activation)

| Release label | Folder | Contents | Gate notes |
|---|---|---|---|
| **1.6.14** (R14a foundation) | `01-R14a-foundation/` | PQ-8, CO-audit, E03 CPU/GPU, ICC, shared colour model (I04) | Use `gates/` or clone with R14a Ids |
| **1.6.14b** (R14b grade) | `02-R14b-grade/` | K5 controls+parity, K6 parse+apply, C1 curves+wheels, C4 look | own gates at activation |
| **1.6.14c** (R14c scopes/lens) | `03-R14c-scopes-lens/` | C2 scopes, C3 match, SF-11 lens profiles+eval, SF-12 LUT export | own gates |
| **1.6.14d** (R14d HDR/pro) | `04-R14d-hdr-pro/` | CO-HDR precision+metadata, PW-2 viewer + reference display, T02/T03 | own gates; HDR preview flag gated |
| **1.6.14e** (R14e stills) | `05-R14e-stills/` | SF-15 RAW, HEIC gap-fill, basic develop | own gates; licence-checked RAW lib |
| **1.6.14f** (R14f platform) | `06-R14f-platform/` | MT debt/flags, QB, PQ-3/4/7, HD-2, readiness, coverage | often parallel / Start-NOW |
| Family gates (draft) | `gates/` | REVIEW / QA / prep / R-release for the colour family | manager clones per split |

## Start-NOW (version-independent)

| Id | Why NOW | Lane / Cursor |
|---|---|---|
| CO-PQ8 | Unlocks clean dep baseline for every colour slice | A · Cursor: no |
| CO-audit | Maps CSV/source lines → symbols; prevents duplicate engines | A · Cursor: no |
| CO-icc | ICC/display contracts + still pipeline notes; unlocks RAW/HEIC/viewer | B/Cursor · yes (docs/contracts) |
| CO-lens-profiles | Licence matrix (Lensfun LGPL / own profiles) before any link | B/Cursor · yes |
| CO-RAW | Licence-clean library shortlist only (no purchase; implement later) | B/Cursor · yes |
| CO-debt | MT-1 D-005 relevant debt/security audit | B/Cursor · yes |
| CO-flags | Flag registry entries for experimental colour paths (docs) | B/Cursor · yes |
| CO-benchmark | Evidence pack scaffolding from existing HDR fixtures | B/Cursor · yes |

**Do not start NOW:** E03-gpu, CO-model (E03+E06 deps), K5/K6/C1 runtime, scopes, match, HDR precision flip, reference display SDKs, CO-develop, T02/T03 golden suite, REVIEW/QA/prep/release.

## Unlock priority (largest fan-out first)

1. CO-PQ8 → CO-audit  
2. CO-E03-cpu → CO-icc → (CO-E03-gpu evidence) → CO-model (after E03 evaluated + E06 reconciled)  
3. CO-model → K5-controls → K5-parity → K6-parse → K6-apply; C1-curves → C1-wheels → C4-look  
4. K5-parity → C2-scopes; C1-wheels → C3-match; CO-model → lens-profiles → lens-eval; K6+C1 → LUT-export  
5. K5-parity + E03-gpu → HDR-precision → HDR-metadata → viewer → reference-display → T02 → T03  
6. CO-icc + PQ8 → RAW / HEIC → develop  
7. Platform PQ/HD/QB/debt in parallel once help surfaces exist  

## Dedupe ledger

| Existing | Relationship |
|---|---|
| `shared/vor/*` + `test/vor.test.ts` | **Canonical** Visual Operation Registry — colour ops register here |
| `shared/colour/policy.ts` + colour-policy spec | **Canonical** policy vocabulary — extend; HDR_PREVIEW_ALLOWED remains false until proven |
| `main/hdr.ts` + HDR CHECKLIST A1–B* | **Canonical** HDR tone-map/export/metadata — CO-HDR extends, does not replace |
| `pasteAttributes.ts` effects group | **Canonical** for C4 — register colour/LUT attr group |
| HEIC worker `main/images.ts` | **Canonical** still decode — SF-15 HEIC gap-fills; RAW is new |
| Effect scopes / filters / SaveLook | Partial K5 surface — parametric grade + LUT are new ops |
| PLAN-1.6.12-expand `04-R14-analysis-ux/` | **Different milestone name collision** — analysis/UX must be renumbered; not Shared colour |
| PLAN-1.6.13-expand AI pack | No colour ownership overlap; analysis-cache may feed C3 later via Depends |
| FIL-* / HW-SCARLETT-* / DAW-GAP-* / FC* | Out of scope; Depends where security/sync required |
| Dolby Vision / 8K delivery / Image Studio depth | Later / deferred — see 90-DEFERRED |

## Inventory coverage (100% of RELEASE-MAP 1.6.14 / CSV colour cells)

| Feature | Proposed Ids |
|---|---|
| K5 | CO-model, CO-K5-controls, CO-K5-parity |
| K6 | CO-K6-parse, CO-K6-apply |
| C1 | CO-C1-curves, CO-C1-wheels |
| C2 | CO-C2-scopes |
| C3 | CO-C3-match |
| C4 | CO-C4-look |
| CO-HDR | CO-HDR-precision, CO-HDR-metadata, CO-viewer, CO-T02 |
| FMT-1 (HDR grading portion) | CO-HDR-precision, CO-HDR-metadata (8K/delivery stays later) |
| PW-2 | CO-E03-cpu/gpu, CO-icc, CO-model, CO-viewer, CO-reference-display, CO-T02/T03 |
| SF-11 | CO-lens-profiles, CO-lens-eval |
| SF-12 | CO-LUT-export |
| SF-15 | CO-RAW, CO-HEIC, CO-develop (+ CO-icc) |
| E03 / I04 / T02 / T03 | R14a + R14d Ids; EXPERIMENT vs APPROVED labelled |
| PQ-3/4/7, HD-2, QB, MT | R14f folder |
| PQ-8 | CO-PQ8 (first) + QA audit:release blocker |

## File counts

| Path | Count |
|---|---|
| 01-R14a-foundation | 6 |
| 02-R14b-grade | 7 |
| 03-R14c-scopes-lens | 5 |
| 04-R14d-hdr-pro | 6 |
| 05-R14e-stills | 3 |
| 06-R14f-platform | 9 |
| gates | 4 |
| **Total task md** | **40** (+ this INDEX + 90-DEFERRED) |

## Readiness check (Track B / FOUNDATIONS)

Existing FFmpeg preview/export and WebGL filter path remain authoritative. Extend VOR + colour policy + HDR helpers; no second colour engine. E03 must prove adapters before GPU path claims. CO-model/viewer wait on recorded E03 evaluation and E06 reconciliation (text evaluation before 1.6.15) — independent audits/licence tasks proceed. FC1 project compatibility remains a Depends for any schema that stores grades/LUTs. No G-DATA/G-MIGRATE/G-MEDIA/G-GPU production adoption authorised by this pack.
