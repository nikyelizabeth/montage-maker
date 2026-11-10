# Proposed tasks — milestone family from PLAN-1.6.12-expand

**Status:** proposed (manager places; do not promote from this folder automatically)  
**Agent:** cursor · **Lane:** C · **Date:** 2026-11-10  
**Sources refreshed:** `planning/roadmap/drafts/1.6.12/` (56 drafts), DECISION-2026-11-06-licensing-split §1, ADDENDUM-DAW-GAPS G-3/G-4, EP-2, MIXER-UX, ME-4, COMBINED-MUSIC-VIDEO CM/VM/MM/SE, STUDIO-CONSISTENCY rounds, PRO-READINESS, RELEASE-MAP row 1.6.12, FOUNDATIONS-PLAN, OWNER-DECISIONS-SPEED, existing `planning/replan/proposed-tasks/*` + queue 35xx/36xx  

## Cursor decision (safe)

1. **Apply the owner-approved three-way split** (DECISION §1) inside this pack so releases stay ≤ ~8–15 feature tasks each. Do **not** mutate RELEASE-MAP / queue here (outside Owns). Manager renumbers published map + later PLAN files at activation.
2. **G-3 plugin formats are slice 0** of 1.6.12 (right after 1.6.11), before mastering DSP — matches RELEASE-MAP “first slice” and DAW-GAPS.
3. **Dedupe, do not rewrite:** meter LUFS core → depend on / absorb `DAW-GAP-MT1..MT3`; sidechain → `DAW-GAP-SC*`; Music Video mix/anchor gaps → `M1-music-video-gaps-from-3462i` + promoted `FC3`; PQ-2 / crash-safe → promoted `FC1`/`FC2`. Proposed files here name those Depends instead of cloning scope.
4. **Licence:** CLAP MIT / LV2 ISC / AU Apple SDK only after SDK licence text verified in-task; non-permissive → DEFERRED-FEATURES row, never silent drop. No GPL in proprietary builds. No purchases.
5. **Unfinished UI** stays dark / labelled; never mark mocks done. Combined mix ARCH-6 step2 stays flagged with old fallback + FFmpeg video path.
6. **SPEED:** `Start-NOW: yes` means Depends are already satisfied or only need docs/contracts (version-independent). Lane B/Cursor = help/docs/tests/harness/benchmark tooling or disjoint Owns; native/RT/plugin-host/security/migration stay Lane A (Claude/opus where required).

## Split map (proposed Release labels)

| Release (after activation) | Prefix | Contents | Gate files |
|---|---|---|---|
| **1.6.12** | `R12a` plugins + `R12b` mastering/mixer | PQ-8, contract audit, PQ-2 verify (or FC1), G-3 AU/CLAP/LV2, meters (via MT*), dither/SRC/formats/stems, MX-6/7 strip+multiband, G-4 VCA/macros, EP-2 modulators, MIXER-UX 1.6.12 rows, ME-4 bus/OS, MX-8/9/10, MS-5, surround/monitor/multichannel, PRO-READINESS measure tasks | `3696-REVIEW`, `3697-QA`, `3698-prep`, `3699-R-release` |
| **1.6.13** (was Combined slice) | `R13` | Combined model/actions/Send-to/transport/mix/record/cache-freeze, CM-1/2/7/8 first then CM-3..6, SE-2/4/8, SU-4, MM-2/5/6 + VM assists that are not already 1.6.8 visuals, docked video viewer, onboarding welcome/help basics | own REVIEW/QA/prep/R (manager assigns numbers) |
| **1.6.14** (was analysis/UX slice) | `R14` | NF-6 analysis, beats, K7 cut-to-beat, anchors, modulation-to-video, lyrics, workspace preset, transpose, loops, exchange, UX catalogue/migrate/levels/activity/a11y/budgets, debt/flags, remaining onboarding/tutorials/benchmark | own gates |

Studio-consistency V2–V7 boards and GAPS publish/client-review/font-manager items that exceed slice budgets are listed in `90-DEFERRED-OR-LATER.md` with explicit follow-up Ids — **not dropped**.

## Start-NOW (version-independent)

| Id | Why NOW | Lane |
|---|---|---|
| R12a-PQ8-refresh | Independent of feature code; unlocks clean dep baseline | A (sonnet) |
| R12a-contract-audit | Docs/planning + symbol binding; unblocks every later Owns narrow | A or C docs assist |
| R12a-G3-licence-matrix | Licence text audit only; no SDK link yet | B/Cursor |
| R12b-targets-sources | MX-9 dated primary-source table (docs) before DSP wiring | B/Cursor |
| R12b-pro-readiness-matrix | Measure/plan gaps from existing QB evidence; no engine change | B/Cursor |
| R13-combined-actions-copy | UI copy/commands once model exists; actions shell can start after model audit | A after R13-model |
| R14-catalogue-tokens | UX-2 ratchet can proceed on Music surfaces independently of Combined | A (haiku) / Cursor UI only if Owns disjoint |

**Do not start NOW:** G-3 host code (needs 1.6.11 VST3 host AE-1 path), Combined mix step2 (needs PQ-2 + transport + owner/manager rendering migration note), K7 cut-to-beat (needs beat analysis + FC3 anchors).

## Unlock priority (largest fan-out first)

1. R12a-PQ8 → R12a-contract-audit → R12a-pq2-verify  
2. R12a-G3-licence-matrix → G3-CLAP → G3-AU → G3-LV2  
3. Meter path: promote/place DAW-GAP-MT1 before R12b-master-ui  
4. R12b-strip-core (MX-6) unlocks strip-finish, VCA/macros, EP-2, Fairlight editors  
5. R13-combined-model + FC3/M1 unlock transport, mix, CM-*, journeys J1-5  

## Dedupe ledger

| Existing proposal / promoted | Relationship to this pack |
|---|---|
| DAW-GAP-MT1/MT2/MT3 | **Canonical** for LUFS/TP/scopes/targets-export; R12b-meter-* are thin placement wrappers / Depends only |
| DAW-GAP-SC1..SC5 | Sidechain engine; R12b-strip-core Depends SC1+SC2, does not re-specify |
| DAW-GAP-SL1..SL4 | Licence/presets/loops search — R14-loop-* Depends SL1/SL3 |
| M1-music-video-gaps-from-3462i | Export mix + beat anchors; R13-combined-mix / R14-anchor Depends |
| FC1..FC5 (promoted) | PQ-2 / recovery / sync / security / RT boundaries — R12a-pq2-verify and R13-transport Depends |
| FIL-* / HW-SCARLETT-* | Out of scope here |
| queue 3520–3579 | VST3 host chain — hard Depends for G-3 |
| queue 3700-PLAN-1.6.13-expand | Sister expand for post-split 1.6.13 numbering; this pack feeds it |

## File list

See `01-R12a-plugins/`, `02-R12b-mastering/`, `03-R13-combined/`, `04-R14-analysis-ux/`, plus gate stubs under `02-R12b-mastering/gates/` and `90-DEFERRED-OR-LATER.md`.
