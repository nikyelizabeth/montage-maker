# Auto Montage (NF-1) — written design

**Release:** 1.8.5  
**Companion report:** `planning/reports/AU-contract.md`  
**Also covers (same review):** mix/quantize/AI-music analysis-cache + AI opt-in questions in sibling specs  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** proposed `5023-NF1-score`, `5024-NF1-timeline`, K7 leftovers `5004`/`5005`, draft `500022`/`500023`, binding from `planning/replan/proposed-tasks/1.8.5-next/00-INDEX.md`

## Goal

Ship **Auto Montage**: score Library shots, pick moments, cut to beats/sections using the **existing** beat/tempo analysis + `cutToBeat`, and produce an **ordinary editable timeline** plus an explainable EDL. Users regenerate, keep, exclude, and request more/less of a class via undoable ops. This extends guided `montagePlan` + cut-to-beat — **never** a second beat detector, mix engine, or black-box editor.

## Already ships (reuse — do not rebuild)

| Piece | Paths / symbols |
|---|---|
| Cut to beat (move joins to grid) | `src/shared/montage/cutToBeat.ts` (`cutToBeat`, `beatGrid`, `alignSceneDurations`); op `trim.cutToBeat`; command `combined.cutToBeat`; `runCutToBeat` / `withGuidedCutToBeat` |
| Beat sources | Music Video `songBeats`; Video `CutToBeatVideoHost` + detected soundtrack beats |
| Guided montage plan | `src/shared/assistant/montagePlan.ts` (`buildMontagePlan`, `MontageStyle`, `parseStyleReply`); `planGuided` / `guidedStyle` IPC |
| Suggested cuts (hints) | `cmWave1.suggestCuts` — **not** Auto Montage generation |
| Shared analysis cache | `src/shared/mediaIndex.ts` (`registerAnalyser`, `AnalysisCacheMaps`, sinks `library-asset` \| `analysis-caches`); music `analysisCacheKey` / `musicAnalysisStore` — **ADR-005: one cache** |

## Model

```
scoreShots(librarySnapshot, options, seed) -> ShotScores
planAutoMontage(scores, beatSource, style, seed) -> AutoMontagePlan
materialiseEdl(plan) -> { opsBatch, edlExplain }
apply via existing ops / edit path -> ordinary timeline clips
```

| Field | Meaning |
|---|---|
| `seed` | Fixed seed ⇒ deterministic plan for fixtures |
| Shot scores | Sharpness / exposure / motion / shake / subjects / audio events / duplicates **as available** from shared analysis; missing signals = honest zeros, not invented AI |
| Beat/section source | Reuse tempo map / detected beats / markers — **same** sources cut-to-beat uses |
| EDL explain | Per-clip reason codes (score dims + beat snap) for UI |
| Keep / exclude | Stable clip or library-item ids; regenerate respects them |
| Style | Extend `MontageStyle` / guided schema additively; unknown fields round-trip |

**v1 result:** ordinary timeline clips the user can trim/move/delete. No proprietary “montage container” that bypasses the normal editor.

## Analysis-cache reuse (binding) — senior-engineer amend

- **One cache, two existing sinks only** (`library-asset` | `analysis-caches`). Register with `registerAnalyser` / `registerMusicAnalyserKeys`. Store via `analysisCacheKey` + existing `AnalysisCaches` / additive `MediaAnalysis` fields (same pattern as `sceneDetect`). No third sink, file, or Map.
- **Reuse signals before new analysers.** Prefer library tier-1 / colour / motion / hashes / loudness already on the asset. Missing signals = honest zeros. `faces` stays reserved (user-named groups only — no identity model).
- Protected entries stay `private` and clear through `clearPrivate` on lock; never `snapshotShared`.
- Video-only projects: Library video analysis + optional detected soundtrack beats; **never** start the audio service solely for Auto Montage.
- Stamp `requires-features` when a project first saves an Auto Montage plan; additive fields only; old projects without the plan open unchanged.

## Optional AI refine — senior-engineer amend

- Prefer **local heuristics** first (score + beat snap).
- Optional text/cloud refine only through existing `CloudClient`: `optIn === true`, key only in sealed `cloud.bin` (`sealText`), `allowsProtected()` **hard-refuses** protected content (not a per-use upload override). Weight files via `models.ts` (hash-pinned; unpinned refused; download after opt-in). No second key file.
- Audio bytes are **not** sent through `cloud.ts` (“only text is ever sent”). A cloud API that accepts audio is out of this activation.

## Persistence (additive)

| Rule | Detail |
|---|---|
| Plan / keep-exclude | Optional project fields + `requires-features` stamp; no destructive migration |
| Absent until used | Old projects without Auto Montage open unchanged |
| Protected | Plans, thumbnails, temps sealed; never shared cache plaintext |
| Ops | Apply via existing ops registry / undo; nothing new in `docs/automation/exposed-commands.json` |

## Modules — reuse / extend / new

| Module | Verdict |
|---|---|
| `cutToBeat.ts`, `songBeats`, CutToBeat hosts | **reuse / extend** (snap after plan; never fork) |
| `montagePlan.ts`, guided assistant | **extend** (style + batch; full score/EDL lives in `autoMontage*`) |
| `src/shared/montage/autoMontage*.ts` (new) | **new** pure score/plan/EDL |
| `mediaIndex.ts` analysis registry | **reuse** only |
| Renderer `AutoMontage*.tsx` | **AU-montage-UI** (not this core) |

## Explicit non-goals

- Second beat engine or BeatThis product naming in UI.
- Full K8 auto-duck recipe UX (sidechain already ships).
- Fake “Auto Montage” that cannot produce an editable timeline.
- Anything in `exposed-commands.json`; decoy new channels.

## Patent note

`planning/legal/PATENT-CHECKLIST.md` §B.1 lists automatic beat-synced montage for attorney FTO before **public** release. Private builds OK in the patent-safe forms already used by cut-to-beat. Neutral feature names only. Record in REVIEW; not a private-dev stop.

## Senior-engineer (pack review, 2026-11-22)

**Verdict:** approve-with-changes (Grok senior-engineer; Sonnet weekly usage exhausted).  
**Must-fix before AU-montage-core:** one-cache/existing sinks; reuse library signals first; CloudClient hard refuse for protected; `requires-features` on first saved plan; decoy fail-closed; no `exposed-commands.json` ids.  
Full pack findings (incl. amp kinds 18/19) live in `planning/reports/AU-contract.md`.
