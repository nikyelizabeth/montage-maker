# Placement plan — proposed tasks that can START NOW

**Id:** PLAN-triage-proposed-tasks-start-now  
**Agent:** cursor · **Lane:** C · **Date:** 2026-11-10  
**Audience:** manager (applies placements; this file does **not** edit `planning/queue*`)  
**Inputs:** `proposed-tasks/1.6.12/`, `1.6.13/`, top-level `DAW-GAP-*` / `M1-*` / `FC*` / `FIL-*` / `HW-SCARLETT-*`, `FOUNDATIONS-PLAN.md`, live `planning/queue` + `planning/queue-b` (+ `queue-c` noted)  
**Rule:** SPEED (owner 2026-11-09) — versions are checkpoints, not gates; place when **Depends + Owns** allow.  
**Honesty rule:** Index `Start-NOW: yes` is a hint only. Rows below require **dependencies met today** (or soft/docs-only). Hard-dep Start-NOW labels that are not met go to **Next wave**.

---

## 0. Snapshot used for Owns / dedupe

### Next 6 lane A queue files (sorted name order)

| # | File | Id | Owns (abbrev) |
|---|---|---|---|
| 1 | `3464-UX-autosave-crash-recovery-snapshots.md` | UX-never-lose-work | `src/main` save/recovery · `src/renderer` Home recovery · `test/` |
| 2 | `3465-UX-cross-app-handoff-round-trip.md` | UX-cross-app-handoff | `src/renderer` menus/handoff · `src/main` linking · `test/` |
| 3 | `3465b-UX-visual-polish-v5.md` | UX-visual-polish-v5 | `src/renderer` timeline/clip/card/meter · theme tokens |
| 4 | `3465e-DAW-keyboard-pads-chords-sound.md` | DAW-keyboard-pads-chords-sound | keyboard pads/chords · MIDI-out path · tests |
| 5 | `3495f4-LEGAL-rename-prores-and-vendor-tag.md` | LEGAL-rename-prores-and-vendor-tag | ProRes UI strings · `encoderArgs`/`split` `-vendor` · help · tests · DESIGN-DECISIONS · reports |
| 6 | `3496-REVIEW-1.6.9.md` | REVIEW-1.6.9 | (none) |

*(1.6.9 QA/prep/R and later 3500\* FC/ARCH follow these; not in the “next 6” window but noted where relevant.)*

### Current lane B queue — Owns hotspots

| Hotspot | Queued Ids touching it |
|---|---|
| `src/renderer` (Convert/Split, studio bars, splash) | 3481e, 3490a–g, 3491c |
| `src/main` updates / splash | 3482b, 3491c |
| `docs/help` / whats-new | 3481j (PQ-7b) |
| Foundations docs/tests | 3489a FC5, 3489b FC4, 3489c FC1 |
| Content licence / presets | **3489e = DAW-GAP-SL1**, **3489g = DAW-GAP-SL2** |
| scripts / CI / task-lint | 3483, 3484 |
| health / complexity | 3481h |
| reports-only | 3490h |

### Lane C queue (context only; not edited)

`3800-PLAN-1.6.14-expand`, `3900-PLAN-1.6.15-expand` — Owns `proposed-tasks/1.6.14|15/` + reports. Avoid colliding proposed-task folders.

### Already queued / promoted — **exclude from START NOW**

| Id / scope | Where |
|---|---|
| FC1, FC4, FC5 | queue-b `3489c/b/a` |
| FC3 (+ MV mix/cuts) | queue-a `3500b`, `3500c` |
| FC2 scope | absorbed by queue-a `3464` UX-never-lose-work (FOUNDATIONS-PLAN) |
| FC6 eval | done (lane C report); no place |
| DAW-GAP-SL1 / SL2 | queue-b `3489e`, `3489g` |
| M1 music-video gaps P0/P1 | covered by `3500b`+`3500c` (do not re-queue M1 file as-is) |

---

## 1. Ranked START NOW (max 25)

Columns: **rank**, path, target lane, suggested queue name/prefix, Owns-overlap vs next-6 A + current B, size, why now.

**Lane key:** A = Claude-best / native-RT / UI-fidelity / security · B = Cursor build/test · C = planning/docs only.

| Rank | Id · path | Lane | Suggested queue file | Owns overlap | Size | Why now |
|---:|---|---|---|---|---|---|
| 1 | **R12a-G3-licence-matrix** · `1.6.12/01-R12a-plugins/3610a-G3-licence-matrix.md` | **C** (docs) or B | `3850-R12a-G3-licence-matrix.md` (queue-c) **or** `3492a-…` (queue-b) | **OK** — Owns `docs/DEPENDENCIES.md`, `planning/legal|reports`, optional DEFERRED; no next-6 A; B free of DEPENDENCIES | small | Unlocks G-3 CLAP/AU/LV2 host work; pure licence audit; **quick win** |
| 2 | **R12b-targets-sources** · `1.6.12/02-R12b-mastering/3613-F-targets.md` | **C** or B | `3851-R12b-targets-sources.md` (queue-c) | **OK** — `docs/help` + `docs/benchmarks` loudness sources (not whats-new); avoid editing PQ-7b’s whats-new file | small | Docs table before metering UI; **quick win**; feeds MT3/targets |
| 3 | **R12a-PQ8-refresh** · `1.6.12/01-R12a-plugins/3601-PQ8-refresh.md` | **A** | `3500d-R12a-PQ8-refresh.md` (after 3500c / before ARCH if desired) | **OK** vs next-6 — Owns `package.json` / lock / native pins / DEPENDENCIES; soft dep “QA-1.6.11” → under SPEED treat as “refresh against current develop” at activation | small | **Unlocks** contract-audit + every R12a Owns narrow; fan-out high |
| 4 | **R12a-contract-audit** · `1.6.12/01-R12a-plugins/3602-F-contract-audit.md` | **A** (C can assist docs) | `3500e-R12a-contract-audit.md` | **OK** — reports + DAW-TRACEABILITY; place **after** #3 | medium | Unlocks meter-place / pro-readiness / G3 code Owns narrowing |
| 5 | **FIL-SAMPLER-1-raise-zone-limit** · `FIL-SAMPLER-1-raise-zone-limit.md` | **A** (or B native+shared) | `3515a-FIL-SAMPLER-1-raise-zone-limit.md` | **OK** vs next-6 — Owns `audioProtocol.ts` MAX_SAMPLER_ZONES + `SourceHost.h` kSamplerMaxZones + tests; disjoint from save/UI polish/keyboard/ProRes | medium | Research done; **unlocks** full SFZ maps → FIL-FACTORY / packs quality |
| 6 | **HW-SCARLETT-1-format-probe** · `HW-SCARLETT-1-format-probe.md` | **B** | `3492b-HW-SCARLETT-1-format-probe.md` | **OK** — native probe harness + `docs/hardware/*` + benchmarks row; no B hotspot collision (avoid simultaneous QUIET with other RT) | medium | Inventory done; fills Solo format matrix; unblocks HW-2..5 |
| 7 | **DAW-GAP-MT1-meter-engine** · `DAW-GAP-MT1-metering-lockfree-tap-and-lufs.md` | **A** (opus) | `3515b-DAW-GAP-MT1-meter-engine.md` (+ thin `3604` place-wrapper optional) | **OK** vs next-6 — native metering/analysis + protocol + vectors; **FLAG** soft vs 3465b if anyone later edits meter *UI* (MT1 is engine-only) | large | Canonical LUFS/TP; **unlocks** MT2/MT3 + R12b mastering strip; prefer permissive in-process (in-task licence pick — not owner purchase) |
| 8 | **R14-ux-catalogue** · `1.6.12/04-R14-analysis-ux/3637-F-catalogue.md` | **A** | `3516a-R14-ux-catalogue.md` | **CONFLICT** with **3465b** (`src/renderer` shared design-system) — place **after 3465b** or narrow Owns to inventory-only + FLAGS | medium | Deps none; UX-2 ratchet unlocks debt/flags follow-ons |
| 9 | **R14-help-viewer** (docs-first slice) · `1.6.12/04-R14-analysis-ux/3681-F-help.md` | **C** docs / **B** if UI | `3852-R14-help-coverage.md` (queue-c docs+COVERAGE) then B for F1 UI | **FLAG** vs **3481j** (`docs/help/whats-new.md`) — OK if Owns = COVERAGE + non-whats-new help trees | medium | Offline help structure; user-visible journey hygiene |
| 10 | **R14-whats-new-i18n** · `1.6.12/04-R14-analysis-ux/3683-F-whats-new-i18n.md` | **B** | `3492c-R14-whats-new-i18n.md` | **CONFLICT** with **3481j PQ-7b** same `docs/help/whats-new.md` — place **after 3481j** | small | Quick i18n/notes polish once PQ-7b frees the file |
| 11 | **PQ8-refresh** (AI family) · `1.6.13/01-R13a-providers/3701-PQ8-refresh.md` | **A** | `3500f-PQ8-refresh-AI.md` **or** merge with #3 into one PQ8 | **CONFLICT** with #3 if both own `package.json` same week — **coalesce** into one refresh covering R12+AI pins | small | Unlocks AI-audit registry chain |
| 12 | **AI-audit** · `1.6.13/01-R13a-providers/3702-AI-audit.md` | **A** (C report assist OK) | `3500g-AI-audit.md` | **OK** — planning/reports + docs evidence; after #11 | small | Prevents duplicate AI engines; **unlocks** registry + ARCH-D01 |
| 13 | **AI-registry** · `1.6.13/01-R13a-providers/3703-AI-registry.md` | **B** | `3493a-AI-registry.md` | **OK** vs B hotspots if Owns stays `src/shared/assistant` + `models.ts` (not renderer studios); after #12 | small | Pure registry types; unlocks credentials/endpoints later |
| 14 | **ARCH-D01** · `1.6.13/06-R13f-arch-briefs/3765-ARCH-D01.md` | **C** or B | `3853-ARCH-D01.md` (queue-c) | **OK** — docs/spec + adr briefs only; after AI-audit | small | Contracts-only; no production cutover |
| 15 | **R12b-pro-readiness** · `1.6.12/02-R12b-mastering/3620-pro-readiness-gate.md` | **A** or B measure | `3516b-R12b-pro-readiness.md` | **OK** — benchmarks/reports; after contract-audit (#4) | medium | Measure gaps from existing QB; no engine change |
| 16 | **R14-debt-D003** · `1.6.12/04-R14-analysis-ux/3643-F-debt.md` | **B** | `3493b-R14-debt-D003.md` | **FLAG** — Owns lists `src/renderer` shared DS (same as catalogue); after #8 + avoid 3490\* renderer week | small | Debt ratchet after catalogue |
| 17 | **FIL-PACKS-1-sound-library-manager-contracts** · `FIL-PACKS-1-sound-library-manager-contracts.md` | **A** docs/types or **C** contracts doc first | `3854-FIL-PACKS-1-contracts.md` (C) → A for types | **OK** if docs-first; code Depends **3489e SL1** (queued) — start docs now, types after SL1 schema merges | medium | Unlocks optional packs without CDN; contracts only |
| 18 | **FIL-ATTRIB-1-credits-cc-by** · `FIL-ATTRIB-1-credits-cc-by.md` | **C**/B docs-first | `3855-FIL-ATTRIB-1-credits.md` | **OK** docs/help credits page; UI later may touch renderer — defer UI past 3490\* | small | Attribution before any CC BY pack; Depends SL1 fields |
| 19 | **FIL-SYNTH-1-polysynth-factory-presets** · `FIL-SYNTH-1-polysynth-factory-presets.md` | **A** | `3517a-FIL-SYNTH-1-polysynth-presets.md` | **FLAG** merge with **3489g SL2** — do not duplicate preset dirs; place after or absorb into SL2 | medium | Factory synth content; high music value |
| 20 | **HW-SCARLETT-2-wasapi-automated** · `HW-SCARLETT-2-wasapi-automated.md` | **B** | `3492d-HW-SCARLETT-2-wasapi-automated.md` | **OK** after #6; QUIET required — coordinate with lane A RT | large | Automated WASAPI matrix; unlocks soaks/loopback |
| 21 | **R12b-meter-place-MT1** · `1.6.12/02-R12b-mastering/3604-F-meter-place-MT1.md` | **A** (planning place) | Promote MT1 as #7; wrapper only if needed | **OK** — planning-only promote; after #4+#7 | small | Ensures R12b Depends point at canonical MT1 |
| 22 | **EN1-debt** (break cycle) · `1.6.13/05-R13e-platform/3756-EN1-debt.md` | **B**/C | `3493c-EN1-debt.md` | **OK** if Owns = `docs/DEBT.md`+FLAGS+FLAKY only; **note:** file Depends PL2 — manager should set Depends:none for docs ratchet | small | Start of debt chain (INDEX Start-NOW; file Depends not met — **manager fix Depends**) |
| 23 | **flags-debt** · `1.6.13/05-R13e-platform/3758-flags-debt.md` | **B** | `3493d-flags-debt.md` | Same docs Owns as EN1; after #22; file Depends `main-debt` (circular with EN1) — **manager linearise** EN1→flags→main | small | FLAGS ratchet; unlocks SP1-budgets |
| 24 | **SP1-budgets** · `1.6.13/05-R13e-platform/3759-SP1-budgets.md` | **B** | `3493e-SP1-budgets.md` | **FLAG** vs FC1/library tests if concurrent; Owns library/analysis + docs; after #23 | small | budgets.json from existing Library scale work |
| 25 | **QB-benchmark** (evidence pack) · `1.6.13/05-R13e-platform/3764-QB-benchmark.md` | **B**/C | `3856-QB-benchmark.md` | **OK** reports/benchmarks; file Depends HD2-journeys **not met** — place only if manager softens to “use existing journey reports” | small | Evidence pack; high planning value if Depends relaxed |

---

## 2. Next wave (deps not met today, or blocked)

Place after the unlocking parent lands (or after manager softens Depends).

| Id | Path | Blocker today | Suggested after |
|---|---|---|---|
| AE-manifest | `1.6.13/.../3711-AE-manifest.md` | Depends **LA-controls** (not Start-NOW) | LA-controls |
| analysis-cache | `3725-analysis-cache.md` | Depends **AE-estimates** | AE-estimates |
| UX4-palette | `3731-UX4-palette.md` | Depends **CX1-search** | CX1-search |
| EN3-policy | `3751-EN3-policy.md` | Depends **SW3-credits** | SW3-credits |
| EN6-flags | `3753-EN6-flags.md` | Depends **EN5-tracing** | EN5-tracing |
| PL1-cli | `3754-PL1-cli.md` | Depends EN6-flags | EN6-flags |
| main-debt | `3757-main-debt.md` | Depends EN1-debt; Start-NOW:no | after #22 |
| ARCH-M01-brief / M04-brief | `3777` / `3778` | Depends ARCH-E/F/T / M03 | those briefs |
| DAW-GAP-MT2 / MT3 | top-level | Depends MT1 | after #7 |
| DAW-GAP-SC1..SC5 | top-level | Needs MX5/PDC / VST3 buses | after inserts+PDC evidence |
| DAW-GAP-SL3 | top-level | **Owner installer-MB decision** | owner + SL1 |
| DAW-GAP-SL4 | top-level | SL2/SL3 indices | after SL2+SL3 |
| FIL-FACTORY-1 / PACKS-2 / SAMPLER-2 / EVAL-1 | top-level | SL1+SAMPLER-1 / staging / eval chain | after #5+#17 |
| HW-SCARLETT-3..6 | top-level | HW-2 + owner loopback / ASIO 3513 | after #20 / 3513 |
| HW-SCARLETT-7 | top-level | **Owner manual batch** — exclude from agent start | owner calendar |
| G-3 host code / Combined mix step2 / K7 | 1.6.12 pack | VST3 host / PQ-2 / beat+FC3 | after 1.6.11 host + FC3 |
| AI-credentials / endpoints / worker | 1.6.13 | security / SSRF / GPU | after registry + designs |
| 1.6.13 gates REVIEW/QA/prep/R | `gates/` | whole family | end of slice |

---

## 3. Excluded (owner / legal / already queued)

| Item | Reason |
|---|---|
| Purchases, public release, signing, ASIO-EXECUTED publish | Owner-only |
| Codec patent / public-distribution legal packets | Owner timing |
| DAW-GAP-SL1 / SL2, FC1/3/4/5, MV-song-mix, 3464↔FC2 | Already queued / absorbed |
| M1-music-video-gaps-from-3462i as a new queue file | Scope already in 3500b/3500c |
| HW-SCARLETT-7 | Owner manual session |
| DAW-GAP-SL3 starter samples | Owner installer size decision |
| GPL / unreviewed weights / marketplace CDN | Licence / deferred |

---

## 4. Manager apply notes (SPEED)

1. **Prefer ranks 1–7 first** — licence + PQ8 + sampler zone + Scarlett probe + MT1 give the largest unlock / evidence fan-out with least Owns conflict.  
2. **Coalesce the two PQ8 tasks** (#3 and #11) into one lane A refresh when activating.  
3. **Fix R13e debt Depends cycle** before placing #22–24 (EN1 → flags → main; drop false PL2/main edges for docs-only).  
4. **Do not auto-trust Index Start-NOW** for AE-manifest / analysis-cache / UX4 / EN3 / EN6 / PL1 / QB / ARCH-M* — file-level Depends are unmet.  
5. **Lane C** is ideal for ranks marked C (licence matrix, targets sources, ARCH-D01, FIL contracts/credits, softened QB).  
6. **Renderer week:** 3490a–g + 3481e already own Music/Combined UI — keep R14 catalogue/debt and any help *UI* off lane B until those clear or Owns are narrowly non-overlapping.  
7. Suggested prefixes: queue-c `3850+` (before 3900 expand), queue-b `3492+` (after 3491c), queue-a `3500d+` / `3515+` (after MV/FC3, before crowding ARCH-B if manager prefers Foundations/Music unlockers).

---

## 5. Codex / cursor decisions

- Ranked by **unlock fan-out × deps-met × Owns clear**, not by release number.  
- Treated Index `Start-NOW: yes` as advisory; demoted hard-dep false positives to Next wave.  
- Suggested queue names are **non-binding**; manager renumbers at promotion.  
- Did not edit `planning/queue*` (Must-not-touch).

**Agent:** cursor  
**Result:** done
