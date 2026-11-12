# Proposed tasks — RELEASE-MAP **1.6.15 Shared effects and motion library** (PLAN-1.6.15-expand)

**Status:** proposed (manager places; do not promote from this folder automatically)  
**Agent:** cursor · **Lane:** C · **Date:** 2026-11-10  
**Sources refreshed:** `planning/roadmap/drafts/1.6.15/` (24 drafts + overview + source-acceptance/hashes), RELEASE-MAP row 1.6.15, FOUNDATIONS / SPEED decisions, feature-inventory.csv cells (M1/M2/W1/MO-FX/SF-2/SF-8/SF-18/CX-4/CP-1/ARCH-7), queue-hold originals embedded in M1/M2/W1 drafts, live code audit (keyframes+kfExpr, KeyframeControls, VOR descriptive, A4 overlays/overlayPresets, filters/effects/transitions, brand.ts app branding ≠ SF-8)

## Cursor decisions (safe)

1. **RELEASE-MAP wins:** milestone **1.6.15 = Shared effects and motion library** (+ graph editor, brand kit, particles/3D titles, preset browser, auto-zoom). Historical PLAN notes saying **1.6.18** for this milestone are superseded by RELEASE-MAP + breadth-first override.
2. **Apply small-release split** (owner preference ≤ ~8 feature tasks / early ship). Five slices below; each gets its own PQ-8 + REVIEW/QA/prep/R at activation if shipped separately. Draft numbers **3905–3949** preserved as Id prefixes for traceability.
3. **Extend, never fork:** `shared/montage/keyframes.ts` / kfExpr / KeyframeControls, `shared/vor/*` (register ops; still descriptive — not a second render executor), A2–A4 filters/overlays/transitions + `overlayPresets`, existing text/Chromium path, oplayer. Tasks add **missing** graph/preset/brand/particle/autozoom behaviour only.
4. **Out of scope here:** GPU compositor, Image/Live studio cores (1.7.x consumers only register later), production G-* cutovers, purchases, GPL in proprietary builds, silent CP-1 drop.
5. **SPEED:** `Start-NOW: yes` = docs/licence/contracts/fixture curves or dep refresh that unlocks fans-out. Prefer unlockers first (PQ8 → debt/flags → contract-audit → SF2-curves → …).
6. **Licence:** no GPL in product; preset import untrusted; font/asset licences retained; no purchases.
7. **Architecture deps:** E06 = EXPERIMENT (TextSpec evaluation before new text engine); G-CAPTURE gates CP-1 backend adoption; I04/T03 consume completed colour/effects slices. Compatible independent audits/fixtures may start.
8. **Name collision:** PLAN-1.6.12-expand **M1-music-video-gaps** ≠ inventory **M1 text animation**. Different Ids; do not merge.

## Split map (proposed Release labels after activation)

| Release label | Folder | Contents | Gate notes |
|---|---|---|---|
| **1.6.15** (R15a foundation) | `01-R15a-foundation/` | PQ-8, contract-audit, debt, flags | Use `gates/` or clone with R15a Ids |
| **1.6.15b** (R15b graph+motion) | `02-R15b-graph-motion/` | SF-2 curves+editor, M1, M2 | own gates at activation |
| **1.6.15c** (R15c presets+brand) | `03-R15c-presets-brand/` | W1 store, CX-4/MO-FX browser, SF-8 | own gates |
| **1.6.15d** (R15d particles+capture) | `04-R15d-particles-capture/` | SF-18 particles/3D titles, CP-1 | own gates; CP-1 schedule vs G-CAPTURE |
| **1.6.15e** (R15e platform) | `05-R15e-platform/` | PQ-3/4/7, HD-2, readiness, coverage | often parallel after surfaces exist |
| Family gates (draft) | `gates/` | REVIEW / QA / prep / R-release | manager clones per split |

## Start-NOW (version-independent)

| Id | Why NOW | Lane / Cursor |
|---|---|---|
| MO-PQ8 | Unlocks clean dep baseline for every effects slice | A · Cursor: no |
| MO-debt | MT-1 relevant debt/D-005 enforcement notes | B/C · yes |
| MO-flags | MT-3 flag registry for dark/experimental paths | B/C · yes |
| MO-contract-audit | Maps CSV/source → symbols (VOR/K1/overlays); prevents duplicate engines | B/C · yes (docs); text conclusions wait E06 |
| MO-CP1-keyframes | Pure editable curves from fixtures/schema; no capture backend | B/C · yes |
| MO-readiness | Foundations/extension-point note for activators | B/C · yes |

**Do not start NOW:** SF2-editor UI, M1/M2 runtime (need E06/audit), W1 protected stores, preset browser (needs stores + music/colour presets), SF8 apply, SF18 GPU-ish particles/3D, CP1-metadata/ui (capture hook), REVIEW/QA/prep/release.

## Unlock priority (largest fan-out first)

1. MO-PQ8 → MO-debt / MO-flags → MO-contract-audit  
2. MO-SF2-curves → MO-SF2-editor; MO-SF2-curves → MO-M1-motion / MO-M2-panel  
3. M1/M2 pickers/layouts → MO-W1-store → MO-preset-browser → MO-SF8-*  
4. MO-preset-browser → MO-SF18-particles → MO-SF18-3d-titles  
5. MO-CP1-metadata (safe hook only) ∥ MO-CP1-keyframes (fixtures) → MO-CP1-ui when real hook verified  
6. Platform PQ/HD/coverage after visible surfaces  

## Dedupe ledger

| Existing | Relationship |
|---|---|
| `shared/montage/keyframes.ts` + kfExpr + KeyframeControls | **Canonical** K1 — SF-2 extends value/speed graph; never replace |
| `shared/vor/*` + `test/vor.test.ts` | **Canonical** registry — effects/presets register here; still descriptive |
| A2–A4 filters/overlays/transitions + overlayPresets | **Canonical** MO-FX ground — browser unifies; particles extend overlays |
| Existing text / Chromium drawTextBlock / textRender | **Canonical** M1/SF-18 text path until E06/TextSpec decision |
| `shared/brand.ts` | App branding only — **not** SF-8 brand kit |
| PLAN-1.6.12 **M1-music-video-gaps** | Different feature (Music Video export gaps) — keep separate |
| PLAN-1.6.12/13/14 packs | Colour/AI/music — consume via Depends (colour presets, music presets); no ownership overlap of effects library |
| FIL-* / HW-SCARLETT-* / FC* / DAW-GAP-* | Out of scope |
| Image/Live full studios | Later — register preset types when cores exist |

## Inventory coverage (100% of RELEASE-MAP 1.6.15 / CSV cells)

| Feature | Proposed Ids |
|---|---|
| SF-2 | MO-SF2-curves, MO-SF2-editor |
| M1 | MO-M1-motion, MO-M1-picker (+ verbatim original in motion) |
| M2 | MO-M2-panel, MO-M2-layout (+ verbatim original in panel) |
| W1 | MO-W1-store, MO-preset-browser (+ verbatim original in store) |
| MO-FX / CX-4 | MO-preset-browser |
| SF-8 | MO-SF8-store, MO-SF8-apply |
| SF-18 | MO-SF18-particles, MO-SF18-3d-titles |
| CP-1 | MO-CP1-metadata, MO-CP1-keyframes, MO-CP1-ui |
| ARCH-7 / EN-8 / T03 | all visuals + QA gate |
| E06 | MO-contract-audit, MO-M1-*, MO-SF18-3d-titles |
| PQ-8 / MT-6 | MO-PQ8 |
| MT-1 / MT-3 | MO-debt, MO-flags |
| PQ-3/4/7, HD-2 | R15e folder |
| PQ-5/9, RH, UX, QB, journeys | QA-1.6.15 |

## File counts

| Path | Count |
|---|---|
| 01-R15a-foundation | 4 |
| 02-R15b-graph-motion | 6 |
| 03-R15c-presets-brand | 4 |
| 04-R15d-particles-capture | 5 |
| 05-R15e-platform | 6 |
| gates | 4 |
| **Total task md** | **29** (+ this INDEX + 90-DEFERRED) |

## Readiness check (Track B / FOUNDATIONS)

**Authoritative note:** `planning/reports/MO-readiness.md` (Lane C 2026-11-10). Living `docs/roadmap/ARCHITECTURE-READINESS.md` is absent — propose creation from that report (Lane C does not edit contended docs).

**Extension points (extend only — never fork):**
1. **VOR registration** — `src/shared/vor/{types,registry,plan}.ts` Stage A descriptive (`OPERATIONS`; nothing reads registry at render time); `test/vor.test.ts`.
2. **Keyframe contract (K1)** — `shared/montage/keyframes.ts` + `kfExpr` / `kfVisual` + `KeyframeControls` / `KeyframeLane` / `keyframeEdits`; SF-2 extends this model.
3. **Preset providers** — today `overlayPresets.ts` `OVERLAY_PRESETS`/`drawPreset` + A2–A4 filters/effects/transitions only; W1/CX-4/SF-8 stores+browser **missing**; `brand.ts` = app name ≠ brand kit.
4. **CP-1 capture metadata** — **no** product desktopCapturer/MediaRecorder/WebCodecs; schema/safe-hook only; Ken Burns ≠ CP-1; fixture-only ≠ capture; full backend waits **G-CAPTURE** (see CAP-contract-audit).

**Non-approvals (this pack never self-approves):** no GPU compositor / G-GPU; E06 remains EXPERIMENT (no TextSpec in src; no `text-decision.md`) — keep Chromium `drawTextBlock`/`textRender`; no G-TEXT / G-CAPTURE / G-DATA / G-MIGRATE / G-MEDIA. Existing preview compositor + FFmpeg remain authoritative (ARCH-7). FC1/project compatibility remains Depends for preset/brand/keyframe schema. CP-1 never silently dropped.
