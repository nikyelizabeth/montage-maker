# Report: PLAN-1.6.12-expand

**Agent:** cursor  
**Lane:** C (docs/planning only)  
**Date:** 2026-11-10  
**Result:** done  
**Commits:** c6fd04e4 (pack) + ad3bbd94 + f0b3dee3 (finalize)

## What / why

Expanded RELEASE-MAP milestone **1.6.12** (DAW mastering + music/video as one production, plus later owner addenda) into concrete proposed build tasks under `planning/replan/proposed-tasks/1.6.12/` for the manager to place. No queue mutation, no product code, no RELEASE-MAP edit (outside Owns).

Refreshed against `planning/roadmap/drafts/1.6.12/` (56 thin drafts) rather than starting from zero; filled gaps the drafts missed (G-3 AU/CLAP/LV2, G-4 VCA/macros, EP-2, MIXER-UX 1.6.12 rows, ME-4, CM waves, SE/SU surfaces, PRO-READINESS).

## Cursor decisions

1. **Apply owner three-way split** (DECISION-2026-11-06-licensing-split §1): proposed Release labels `1.6.12` / `1.6.13 (split)` / `1.6.14 (split)` inside the pack. Manager renumbers map + later PLAN files at activation.
2. **G-3 is slice 0** of 1.6.12 (licence matrix → CLAP → AU → LV2), before mastering DSP.
3. **Dedupe** meters/sidechain/Music Video sync with existing `DAW-GAP-MT*`, `DAW-GAP-SC*`, `M1-*`, promoted `FC1`–`FC5` via Depends / placement wrappers — no forked DSP specs.
4. **Overflow preserved** in `90-DEFERRED-OR-LATER.md` (studio-consistency rounds, GAPS publish, immersive later, GPU gated) — not dropped.
5. **Start-NOW** marked on PQ-8, contract audit (docs), G-3 licence matrix, MX-9 sources doc, pro-readiness matrix, several R14 docs/UX ratchet items.

## Deliverables

| Path | Role |
|---|---|
| `planning/replan/proposed-tasks/1.6.12/00-INDEX.md` | Split map, Start-NOW, unlock order, dedupe ledger |
| `01-R12a-plugins/` (7) | PQ-8, audit, PQ-2 verify, G-3 licence+CLAP+AU+LV2 |
| `02-R12b-mastering/` (22+4 gates) | Mastering/mixer/VCA/EP-2/ME-4/surround + REVIEW/QA/prep/R |
| `03-R13-combined/` (12) | Combined model→mix, CM waves, SE/SU, welcome, QA stub |
| `04-R14-analysis-ux/` (25) | NF-6→K7, loops/exchange, UX/HD/PQ, benchmark, QA stub |
| `90-DEFERRED-OR-LATER.md` | Consistency rounds / GAPS / immersive / GPU |
| This report | Evidence |

**File count:** 72 markdown files under `proposed-tasks/1.6.12/`.

## Lane / Cursor suitability (summary)

| Suitable for Cursor / Lane B | Lane A only (native/RT/security/migration) |
|---|---|
| R12a-G3-licence-matrix, R12b-targets-sources, R12b-pro-readiness (docs), R14 help/whats-new/tutorials/budgets/debt/flags, partial help on UI tasks | G-3 hosts, strip/DSP, VCA/EP-2, Combined transport/mix, NF-6, K7, migrations, QA/REVIEW/release |

## Tests

None (planning task). Lane C forbids builds/npm test/qa:ui/native/GPU. No pass claimed.

## Not done / manager follow-ups

- Place Start-NOW tasks into queue-c / queue-b / queue with real Owns narrowed at activation.
- Renumber RELEASE-MAP + later PLAN files when activating the split (not done here).
- Refresh `docs/roadmap/DAW-TRACEABILITY-2026-11-04.md` at activation (outside this Owns).
- Sister queue file `3700-PLAN-1.6.13-expand.md` should consume `03-R13-combined/` numbering.
- Drafts under `planning/roadmap/drafts/1.6.12/` left untouched (read-only refresh source).

## Readiness check (Track B / FOUNDATIONS)

Existing two-engine architecture remains; Combined mix stays flagged ARCH-6 step2 with fallback. PQ-2/FC1 before Combined schema. FC3/M1 required before transport/anchors/export-mix claims. No new engine authorized.

## Entry dirty (not committed)

Shared worktree noise on entry (lane A planning/src/docs help shots, queue deletes, etc.). Listed for log only; **not** included in this commit.

## Agent

Agent: cursor  
Result: done
