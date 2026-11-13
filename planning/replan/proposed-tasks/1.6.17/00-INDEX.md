# Proposed tasks — RELEASE-MAP **1.6.17 Capture engine core** (PLAN-1.6.17-expand)

**Status:** proposed (manager places; do not promote from this folder automatically)  
**Agent:** cursor · **Lane:** C · **Date:** 2026-11-10  
**Sources refreshed:** `planning/roadmap/drafts/1.6.17/` (40 drafts + overview + source-acceptance/task-index), RELEASE-MAP row 1.6.17, FOUNDATIONS-PLAN.md, OWNER-DECISIONS-2026-11-09-SPEED.md, proposed-tasks 1.6.12–1.6.16 (dedupe), live code audit (thumbCrop/panelCrop/preview capture/frameStrip; browser display-media empty grant; `docs/benchmarks/capture-decision.md` **absent**; no product desktopCapturer/MediaRecorder/WebCodecs/ScreenCaptureKit/PipeWire backend found)

## Cursor decisions (safe)

1. **RELEASE-MAP wins:** milestone **1.6.17 = Capture engine core** (+ game capture, separate audio tracks, markers/save-last, profiles, quick trim, Mac/Linux parity, 4K60 budget). Historical PLAN notes (old 1.6.11/1.6.16 capture, prefixes 3910–3999) resolve by milestone name.
2. **Core-only override:** plan CC-1..6, LC-1..6, CP-2, CP-3, CP-9, G9-CAP-1/3/4, GC-1, SW-7, MP-4 wiring, PQ/HD hygiene. **Do not plan** ST-9/ST-10, CP-4/5/6/8/10/11/13, CP-1/7/12, HDR here — Capture depth is RELEASE-MAP **1.8.17** (PLAN text said 1.8.11 Localization — stale; map wins). Finer deferred rows (CP-7→1.8.18, CP-12→1.8.13, CC-7→1.8.20, etc.) preserved in 90-DEFERRED.
3. **Apply small-release split** (≤ ~8 feature tasks preferred). Six slices below; each gets own PQ-8 + REVIEW/QA/prep/R at activation if shipped separately. Draft numbers **4105–4149** preserved; split gates use PLAN `4149za…` / `4149zw–zz` only after authorized activation.
4. **Extend, never fork:** reuse thumbCrop/panelCrop/preview capture/frameStrip/encrypted stores/Player/Library/jobs/VOR/SA4/SW-10 markers/hardware.ts. Tasks add **missing** capture-source model, screenshots, crash-safe writer integration, privacy, profiles, parity adapters — never a second player/recorder/DAW capture path.
5. **G-CAPTURE / E05 / I06:** `capture-decision.md` absent; 4099y0 prototype EXPERIMENT. Writer/separate audio/recovery ship on path B + Chromium fallback without implying I06. Native/backend adoption needs scoped owner G-CAPTURE record. No libobs/GPL.
6. **SPEED:** `Start-NOW: yes` = PQ-8, CAP-contract-audit, CAP-readiness, CC1-readiness/source-contract (docs/contracts), F06 admission design, MT-debt-flags docs.
7. **Dedupe vs 1.6.12–1.6.16:** MO-CP1 (1.6.15) = motion/auto-zoom capture *metadata/keyframes* ≠ desktop capture core; SW-10 Capture residual consumed here via CP-3; colour/effects/AI/music packs are Depends only.
8. **Licence:** no GPL/libobs; no purchases; game capture = OS APIs only (GC-1).

## Split map (proposed Release labels after activation)

| Release label | Folder | Contents | Gate notes |
|---|---|---|---|
| **1.6.17** (R17a foundation) | `01-R17a-foundation/` | PQ-8, CAP audit/readiness, CC-1, F06, UX-7 | clone gates / 4149za… |
| **1.6.17b** (R17b crop+frames+shots) | `02-R17b-crop-frames-shots/` | CC-2, CC-3, CC-4 | own gates; may ship before recorder adoption |
| **1.6.17c** (R17c recording core) | `03-R17c-recording-core/` | LC writer/recovery/UI, CP-2, destinations/Player, CC-6 | own gates; recording-safety never postponed |
| **1.6.17d** (R17d markers/profiles/trim) | `04-R17d-markers-profiles-trim/` | CP-3, CP-9, G9-CAP-1 | own gates |
| **1.6.17e** (R17e parity/hw/perf) | `05-R17e-parity-hw-perf/` | G9-CAP-3/4, GC-1, SW-7, T03, MT debt/flags | own gates; platform artifacts labelled |
| **1.6.17f** (R17f platform) | `06-R17f-platform/` | PQ-3/4/7, HD-2, coverage, closeout | often parallel after surfaces |
| Family gates (draft) | `gates/` | REVIEW / QA / prep / R-release | manager clones per split |

## Start-NOW (version-independent)

| Id | Why NOW | Lane / Cursor |
|---|---|---|
| PQ8-refresh | Unlocks clean dep baseline for every capture slice | A · no |
| CAP-contract-audit | Maps inventory → symbols; blocks duplicate pipelines | C · yes |
| CAP-readiness | Foundations/extension-point note for activators | C · yes |
| CC1-readiness | ADR / go-no-go ledger vs missing capture-decision.md | B/C · yes (docs) |
| CC1-source-contract | Pure capture-source model contracts (Live reuse) | B/C · yes (contracts) |
| F06-admission | Compute admission protecting RT + recording | A · no |
| MT-debt-flags | MT-1/3 D-005 / capture flag registry | B/C · yes |

**Do not start NOW:** crop editor UI, screenshots runtime, writer/I06, recording UI, encrypted rolling buffer, native macOS/Linux/game adapters, 4K60 soak, PQ-3/4/7 (need surfaces), REVIEW/QA/prep/release.

## Unlock priority (largest fan-out first)

1. PQ8 → CAP-contract-audit → CAP-readiness → CC1-readiness → CC1-source-contract → F06  
2. CC2 crop model → CC2 editor ∥ CC3 frames ∥ CC4 grants/region/save (R17b independent of I06)  
3. LC writer (gated) → encrypted writer → recovery → start/stop → browser/stream → CP-2 → destinations/Player → CC-6  
4. CP-3 markers → buffer → CP-9 → G9 quick trim  
5. G9 macOS ∥ Linux ∥ GC-1 ∥ SW-7 → T03 → 4K60 → MT debt/flags  
6. Platform PQ/HD/coverage/closeout → REVIEW → QA → prep → R-release  

## Dedupe ledger

| Existing | Relationship |
|---|---|
| `shared/thumbCrop.ts` CropChoice/ASPECTS | **Canonical** thumbnail crop — CC-2 extends source-pixel crop + 21:9; never replace thumb behaviour |
| `shared/montage/panelCrop.ts` | **Canonical** composition clamp — retain tests |
| `preview/capture.ts` captureCanvas | Composition PNG thumbs — **not** decoder-accurate / desktop screenshot |
| `main/frameStrip.ts` | Thumbnail strip decode — **not** source-res frame export; D-005 audit before reuse |
| `browser.ts` setDisplayMediaRequestHandler → empty | **Canonical** deny arbitrary-page capture; brokered route is separate |
| `shared/montage/markers.ts` + SW-10 (1.6.16) | **Canonical** marker stores — CP-3 wires capture markers |
| `hardware.ts` | Capability register — SW-7 extends detected/tested/recommended |
| MO-CP1 (1.6.15 pack) | Auto-zoom / motion **metadata** — different feature; Depends only |
| PLAN-1.6.12..1.6.16 packs | Colour/effects/AI/compositing/music — consume via Depends |
| FIL-* / HW-SCARLETT-* / FC* / DAW-GAP-* | Out of scope |
| Live scenes / streaming / live compositor | **1.7.x** — reuse contracts only |
| Capture depth extras (ST-9/10, CP-4…) | **1.8.17** (+ finer map rows) |

## Inventory coverage (100% of RELEASE-MAP 1.6.17 / core override)

| Feature | Proposed Ids |
|---|---|
| PQ-8 / MT-6 | PQ8-refresh |
| CC-1 | CC1-readiness, CC1-source-contract, CAP-contract-audit, CAP-readiness |
| F06 | F06-admission |
| UX-6/7 | UX7-navigation |
| CC-2 | CC2-crop-model, CC2-crop-editor |
| CC-3 | CC3-exact-frame, CC3-frame-sequence |
| CC-4 | CC4-screen-grants, CC4-region-ui, CC4-save-clipboard |
| LC-1..6 / CC-5 | LC-writer-integrate … LC-destinations-player, LC-browser-stream, LC-start-stop, LC-recovery |
| CC-6 | CC6-privacy-gate (+ grants/save tasks) |
| CP-2 / MP-4 | CP2-audio-grants, CP2-sync-tracks, LC-destinations-player |
| CP-3 | CP3-markers, CP3-buffer |
| CP-9 | CP9-profiles |
| G9-CAP-1 | G9-quick-trim |
| G9-CAP-3 | G9-macos, G9-linux |
| G9-CAP-4 / QB | G9-4K60-budget |
| GC-1 | GC1-game-capture |
| SW-7 | SW7-hardware |
| T03 / RH-1 / EG-1 | T03-torture + QA gate |
| MT-1/3 | MT-debt-flags |
| PQ-3/4/7, HD-2 | R17f folder + CAP-coverage |
| Closeout / gates | capture-closeout, REVIEW, QA, prep, R-release |

## File counts

| Path | Count |
|---|---|
| 01-R17a-foundation | 7 |
| 02-R17b-crop-frames-shots | 7 |
| 03-R17c-recording-core | 9 |
| 04-R17d-markers-profiles-trim | 4 |
| 05-R17e-parity-hw-perf | 7 |
| 06-R17f-platform | 6 |
| gates | 4 |
| **Total task md** | **44** (+ this INDEX + 90-DEFERRED; generator `_gen.mjs` optional delete) |

## Readiness check (Track B / FOUNDATIONS)

Full ledger: **`planning/reports/CAP-readiness.md`** (2026-11-10, Agent: cursor). No product capture backend today (`desktopCapturer`/`MediaRecorder`/`WebCodecs`/`ScreenCaptureKit` absent in `src/`); `docs/benchmarks/capture-decision.md` missing.

**Extension points (extend only):** (A) capture-source model contracts — missing, CC1; (B) writer/segment/manifest — ADR EXPERIMENT + audio `recordingStore` patterns, LC-* path B without implying I06; (C) platform capability matrix — extend `hardware.ts` (SW-7); (D) measured budgets — after E05 / G9-4K60, then NEW capture-decision.md.

**Status labels:** **E05** = EXPERIMENT (4099y0); **I06** = PRODUCTION MIGRATION (blocked without scoped G-CAPTURE); **F06** = APPROVED IMPLEMENTATION (R17a admission); **T03** = APPROVED IMPLEMENTATION (R17e + QA); **FC2** = Foundations Depends for project save/recovery (complementary to LC writer recovery). Compatible work = contracts, crop/frame/screenshot paths, path-B writer/recovery. Live Studio reuses source model / recorder/segments/recovery / indicator+Stop / protected guard — **no** Live scenes/streaming here (**1.7.0+**).

**Non-approvals:** no G-CAPTURE / G-DATA / G-MIGRATE / G-MEDIA / G-GPU / G-TEXT / G-DOCS self-approve; no libobs/GPL; no purchases; no second capture pipeline. Deferred list matches `90-DEFERRED-OR-LATER.md` (ST-9/10, CP-4/5/6/8/10/11/13, CP-1/7/12, HDR, CC-7..10, I06, Live scenes, libobs, purchases). ARCHITECTURE-READINESS shared files contended — rows proposed in CAP-readiness report only.

## Architecture programme items (estimates ≠ approval)

- **E05** — capture prototype (4099y0): **EXPERIMENT** until measured go/no-go.  
- **I06** — production capture migration: **PRODUCTION MIGRATION**; NOT scheduled without scoped G-CAPTURE.  
- **F06** — compute admission: **APPROVED IMPLEMENTATION**; R17a task.  
- **T03** — torture/restore: **APPROVED IMPLEMENTATION**; R17e + QA gate.  
- **FC2** — crash-safe project save/recovery: Foundations Stage 1 Depends (≠ capture segment recovery).  
