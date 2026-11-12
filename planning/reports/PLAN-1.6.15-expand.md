# Report: PLAN-1.6.15-expand

**Agent:** cursor  
**Lane:** C (docs/planning only)  
**Date:** 2026-11-10  
**Result:** done  
**Commits:** c18e5c93 + cc823786 + 7f9d5f2a

## What / why

Expanded RELEASE-MAP milestone **1.6.15 Shared effects and motion library** into concrete proposed build tasks under `planning/replan/proposed-tasks/1.6.15/` for the manager to place. No queue mutation, no product code, no RELEASE-MAP edit (outside Owns).

Refreshed against `planning/roadmap/drafts/1.6.15/` (24 draft tasks + overview + source-acceptance/hashes) rather than starting from zero. Converted each draft into **house task format** with Start-NOW, Cursor-suitable, Agents, Requested, Slice, Preservation (including verbatim M1/M2/W1 originals where present), narrowed Owns hints, and binding commit/licence rules. Added MT-1 debt, MT-3 flags, HD-2, readiness, and coverage tasks to match platform hygiene from prior expands.

## Code audit (read-only; what already exists)

| Layer | Evidence | Task implication |
|---|---|---|
| Keyframes (K1) | `src/shared/montage/keyframes.ts`, `kfExpr.ts`, `KeyframeControls.tsx`, `keyframeEdits.ts` | SF-2 **extends** value/speed graph — never replace |
| VOR | `src/shared/vor/{types,registry,plan}.ts`, `test/vor.test.ts` | Register effects/presets here; still descriptive metadata |
| Overlays / filters | CHECKLIST A4; `overlayPresets` / filters / effects / transitions | MO-FX ground + SF-18 particle reuse |
| Text path | Chromium `drawTextBlock` / `main/textRender.ts` | M1/SF-18 until E06/TextSpec adoption |
| App brand | `shared/brand.ts` | **Not** SF-8 brand-kit storage |
| Style presets / brand kit / unified browser / auto-zoom | No product SF-8/CX-4/CP-1 surfaces found in draft-era audit | Greenfield on shared contracts |
| PLAN-1.6.12 M1-music-video-gaps | Different Id meaning | Keep separate from inventory M1 text animation |

No unit/build/harness run (Lane C forbids). No pass claimed beyond file-count checks from this session.

## Cursor decisions

1. **RELEASE-MAP 1.6.15 = Shared effects and motion library** wins over historical **1.6.18** numbering in older PLAN notes.
2. **Five-way split** R15a…R15e so each shippable slice stays small; draft numbers 3905–3949 kept for traceability; manager clones gates per slice when activating.
3. **Start-NOW unlockers:** MO-PQ8, MO-debt, MO-flags, MO-contract-audit (docs/ledger), MO-CP1-keyframes (fixtures), MO-readiness.
4. **CP-1 not dropped:** metadata may use safe existing hook; keyframes from fixtures; UI waits verified real hook / G-CAPTURE if backend adoption needed.
5. **E06 EXPERIMENT** remains; Chromium text path continues until TextSpec decision. No GPU compositor.
6. **Dedupe:** no ownership overlap with 1.6.12/13/14 packs beyond Depends on music/colour presets; M1 name collision documented.

## Deliverables

| Path | Role |
|---|---|
| `planning/replan/proposed-tasks/1.6.15/00-INDEX.md` | Split map, Start-NOW, unlock order, dedupe, coverage |
| `01-R15a-foundation/` (4) | PQ-8, audit, debt, flags |
| `02-R15b-graph-motion/` (6) | SF-2, M1, M2 |
| `03-R15c-presets-brand/` (4) | W1, CX-4/MO-FX browser, SF-8 |
| `04-R15d-particles-capture/` (5) | SF-18, CP-1 |
| `05-R15e-platform/` (6) | PQ-3/4/7, HD-2, readiness, coverage |
| `gates/` (4) | REVIEW / QA / prep / R-release family stubs |
| `90-DEFERRED-OR-LATER.md` | GPU compositor, Image/Live cores, G-* gates, CP-1 schedule |
| This report | Evidence |

**File count:** 31 markdown files under `proposed-tasks/1.6.15/` (29 tasks + INDEX + deferred).

## Lane / Cursor suitability (summary)

| Suitable for Cursor / Lane B–C | Lane A only |
|---|---|
| MO-debt, MO-flags, MO-contract-audit, MO-SF2-curves, MO-CP1-keyframes, MO-PQ4-help, MO-PQ3-i18n, MO-PQ7-demo, MO-HD2, MO-readiness, MO-coverage | MO-PQ8, MO-SF2-editor, M1/M2 runtime, W1 store, preset browser, SF8 store/apply, SF18, CP1-metadata/ui, REVIEW/QA/prep/release |

## Inventory coverage

100% of reconciliation inventory rows for this milestone: M1, M2, W1, MO-FX, CX-4, SF-2, SF-8, SF-18, CP-1, ARCH-7, plus PQ-3/4/7/8, HD-2, MT debt/flags, E06/T03 scaffolding. Image/Live cores, GPU compositor, and G-* production cutovers explicitly deferred with criteria preserved.

## Tests

None (planning task). Lane C forbids builds/npm test/qa:ui/native/GPU.  
Verified this session: 29 task files written into 5 slice folders + gates; INDEX + deferred present (`Get-ChildItem` count **31** md under `1.6.15/`).

## Not done / manager follow-ups

- Place Start-NOW tasks into queue-c / queue-b / queue with Owns narrowed at activation.
- Clone per-slice gate numbers when splitting ships.
- Reconcile E06 vs M1/SF-18-3d Depends and G-CAPTURE vs CP-1-ui before activating those Ids.
- Do not promote drafts/ folder directly — use this proposed-tasks pack.
- **Manager: delete** `planning/replan/proposed-tasks/_gen-1.6.15.mjs` (generator outside Owns subfolder).

## Readiness check (Track B / FOUNDATIONS)

Two-engine architecture unchanged (preview + FFmpeg). Extend keyframes/VOR/overlays/text. FC1 remains Depends for preset/brand/keyframe schema. No new engine authorised. G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-TEXT/G-CAPTURE production work stays behind explicit approval.

## Entry dirty (not committed)

Shared worktree noise on entry (lane A planning/src/docs help shots, queue deletes, etc.). Listed for log only; **not** included in this commit.

## Agent

Agent: cursor  
Result: done
