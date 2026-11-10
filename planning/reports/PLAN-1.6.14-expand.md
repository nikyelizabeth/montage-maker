# Report: PLAN-1.6.14-expand

**Agent:** cursor  
**Lane:** C (docs/planning only)  
**Date:** 2026-11-10  
**Result:** done  
**Commits:** a6cf8e40 + 58652ccf + 2f47b0d4

## What / why

Expanded RELEASE-MAP milestone **1.6.14 Shared colour model** into concrete proposed build tasks under `planning/replan/proposed-tasks/1.6.14/` for the manager to place. No queue mutation, no product code, no RELEASE-MAP edit (outside Owns).

Refreshed against `planning/roadmap/drafts/1.6.14/` (40 draft tasks + overview + source-acceptance/hashes) rather than starting from zero. Converted each draft into **house task format** with Start-NOW, Cursor-suitable, Agents, Requested, Slice, Preservation (including verbatim K5/K6/C1–C4 originals where present), narrowed Owns hints, and binding commit/licence rules.

## Code audit (read-only; what already exists)

| Layer | Evidence | Task implication |
|---|---|---|
| VOR | `src/shared/vor/{types,registry,plan}.ts`, `test/vor.test.ts` | Colour ops **register** here — never a second registry |
| Colour policy | `src/shared/colour/policy.ts`; `HDR_PREVIEW_ALLOWED=false` | Extend vocabulary; keep preview gate until measured |
| HDR stack | `src/main/hdr.ts`, CHECKLIST HDR A1–B*, hdr* tests | CO-HDR **extends** tone-map/export/metadata |
| Paste Attributes | `src/shared/montage/pasteAttributes.ts` | C4 = colour/LUT attr group on existing ED-PA |
| HEIC/HEIF | `main/images.ts` worker; `UNSUPPORTED_IMAGE_EXTS` lists RAW | HEIC gap-fill; RAW **new** (licence-checked) |
| Looks / filters | `filters.ts` / `gradeGains` / SaveLook | Partial looks — not parametric K5/C1 |
| LUT .cube / curves / scopes / OCIO / Lensfun | **No** product matches in `src/` | Greenfield ops on shared model |

No unit/build/harness run (Lane C forbids). No pass claimed beyond file-count checks from this session.

## Cursor decisions

1. **RELEASE-MAP 1.6.14 = Shared colour model wins** over PLAN-1.6.12-expand’s provisional analysis/UX label `1.6.14`. Manager renumbers analysis/UX; acceptance preserved in that pack.
2. **Six-way split** R14a…R14f so each shippable slice stays small; draft numbers 3805–3849 kept for traceability; manager clones gates per slice when activating.
3. **Start-NOW unlockers:** CO-PQ8, CO-audit, CO-icc, CO-lens-profiles (licence), CO-RAW (licence shortlist), CO-debt, CO-flags, CO-benchmark.
4. **Licence:** Lensfun LGPL-3 dynamic+replaceable + CC BY-SA attribution, or own/user profiles; no GPL in product; no purchases; unreviewed RAW libs deferred.
5. **E03 EXPERIMENT** before GPU claims; **E06** prerequisite conflict recorded — CO-model/viewer wait for reconciliation; independent licence/audit tasks proceed.
6. **FMT-1** in this pack = HDR grading integrity only; 8K/delivery later.

## Deliverables

| Path | Role |
|---|---|
| `planning/replan/proposed-tasks/1.6.14/00-INDEX.md` | Split map, Start-NOW, unlock order, dedupe, coverage |
| `01-R14a-foundation/` (6) | PQ-8, audit, E03, ICC, CO-model |
| `02-R14b-grade/` (7) | K5, K6, C1, C4 |
| `03-R14c-scopes-lens/` (5) | C2, C3, SF-11, SF-12 |
| `04-R14d-hdr-pro/` (6) | CO-HDR, PW-2 viewer/ref, T02/T03 |
| `05-R14e-stills/` (3) | SF-15 RAW/HEIC/develop |
| `06-R14f-platform/` (9) | MT/PQ/HD/QB/readiness/coverage |
| `gates/` (4) | REVIEW / QA / prep / R-release family stubs |
| `90-DEFERRED-OR-LATER.md` | Dolby/8K/Image/Live/licence blocks + name collision |
| This report | Evidence |

**File count:** 42 markdown files under `proposed-tasks/1.6.14/` (40 tasks + INDEX + deferred).

## Lane / Cursor suitability (summary)

| Suitable for Cursor / Lane B | Lane A only |
|---|---|
| CO-icc, CO-lens-profiles, CO-RAW (licence), CO-HEIC extend, CO-LUT-export, CO-debt/flags/benchmark/help/i18n/demo/tutorial/readiness/coverage | PQ8, audit, E03 CPU/GPU, CO-model, K5/K6/C1 runtime+parity, scopes/match, HDR precision, viewer/reference display, develop, T02/T03, REVIEW/QA/prep/release |

## Inventory coverage

100% of reconciliation inventory rows for this milestone: K5, K6, C1–C4, CO-HDR, FMT-1 (grading), PW-2, SF-11, SF-12, SF-15, plus PQ-3/4/7/8, HD-2, QB, MT debt/flags, E03/I04/T02/T03 scaffolding. Dolby Vision / 8K delivery / Image Studio depth explicitly deferred with criteria preserved.

## Tests

None (planning task). Lane C forbids builds/npm test/qa:ui/native/GPU.  
Verified this session: 40 task files written into 6 slice folders + gates; INDEX + deferred present (`Get-ChildItem` count 42 md under `1.6.14/`).

## Not done / manager follow-ups

- Place Start-NOW tasks into queue-c / queue-b / queue with Owns narrowed at activation.
- Renumber PLAN-1.6.12-expand analysis/UX away from `1.6.14` label; assign per-slice gate numbers when splitting ships.
- Reconcile E06 vs CO-model/viewer Depends before activating those Ids.
- Do not promote drafts/ folder directly — use this proposed-tasks pack.
- **Manager: delete** `planning/replan/proposed-tasks/_gen-1.6.14.mjs` (generator outside Owns subfolder).

## Readiness check (Track B / FOUNDATIONS)

Two-engine architecture unchanged. Extend VOR/colour-policy/HDR/pasteAttributes/HEIC. FC1 remains Depends for grade/LUT schema. No new engine authorised. G-DATA/G-MIGRATE/G-MEDIA/G-GPU production work stays behind explicit approval.

## Entry dirty (not committed)

Shared worktree noise on entry (lane A planning/src/docs help shots, queue deletes, etc.). Listed for log only; **not** included in this commit.

## Agent

Agent: cursor  
Result: done
