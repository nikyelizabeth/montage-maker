# 1.6.14 Shared colour model - DRAFT
Agent: Codex
Status: draft; activation requires Lane A refresh
Snapshot: lane-b at39e9b3d; planning-only, no product changes or performance/support claims.

## Journey status first
No journey was run or newly enabled by this planning task. Intended outcomes: J4 colour stage, J5 basic RAW development and improvements to existing video stages of J1/J2/J3. Full Live1.7.0 and Image1.7.2 journeys are not yet available; test shared adapter contracts here and run real studio journeys in their core releases.

## Authority, size and activation
3800 PLAN override and RELEASE-MAP assign Shared colour model to1.6.14; older1.6.12/1.6.13/1.6.17/1.6.18 colour references map by milestone. Prefixes3805..3840 (step1) plus3845 REVIEW,3847 QA,3848 prep,3849 runner release. No queue promotion, release-map mutation or release publication is authorized by this draft.
40 tasks =36 implementation/integration/support tasks plus4 gates. This is substantially above6-8 feature tasks and includes risky colour integration. Do not activate wholesale. Proposed user-visible slices: (A) basic correction/LUT import/curves+wheels plus colour foundation; (B) scopes/match/look/LUT export/lens; (C) professional OCIO/ICC/HDR/reference display; (D) RAW/HEIC development. E03 evidence informs A/C and may require C foundations before A. Every slice needs refreshed dependency hygiene, help/i18n/demo/tutorial/benchmark work and REVIEW/QA/prep/release gates. No criteria disappear in a split.
This is a split PROPOSAL, not a new release group or renumbering. Lane A must reconcile dependencies and current unpublished versions/map before activation; reserved3849za..3849zz pattern from PLAN may be used only then. Current draft keeps all acceptance in one place.

## Observed implementation (read-only audit, not test evidence)
- src/shared/colour/policy.ts: types only, HDR_PREVIEW_ALLOWED=false; precision/primaries/chroma/five-stage capability vocabulary exists. docs/spec/2026-11-05-colour-policy.md explicitly says no output change yet.
- src/shared/vor/registry.ts: descriptive looks/blends/transitions, current display-rgb8; cost/live/out-of-core/parity descriptors exist. Reuse and extend; registry alone is not runtime evaluation.
- src/main/hdr.ts: PQ/HLG10-bit BT.2020 export, SDR conversion, metadata/tag/cache helpers; hdrMetaFor currently derives MaxFALL400. Extend metadata handling rather than replace HDR pipeline.
- src/main/images.ts: sharp, protectedBuffer/localFile and existing lazy HEIC/HEIF worker pool. SF-15 HEIC is gap-filling, not a second importer.
- src/shared/montage/pasteAttributes.ts: registerAttrGroup extension explicitly intended for colour/C4; reuse group copying, compatibility/refusal, undo transaction.
- rg for lut3d/.cube/colourCorrection/colorCorrection/OpenColorIO in src/test returned no matches (exit1). No broad claim of working LUT import based on the source addendum's “already exists” wording; audit must resolve current implementation.
- Existing test files: hdr.test.ts,hdrOut,hdrKeep,hdrExport,hdrEncode,hdrBuild,hdrSpike,vor.test.ts,pasteAttributes.test.ts. Keep them; new task-specific tests require actual implementation and commands recorded on activation.
- CHECKLIST records completed HDR input/export and effect scopes, not current complete grading/scopes. Feature inventory marks K5,K6,C1-C4 planned and CO-HDR existing HDR groundwork.
No current benchmark measurements were produced. CO-audit/CO-benchmark must select latest same-studio evidence at activation; do not invent reference-app comparisons.

## Dependency and readiness check
QA-1.6.13 must actually finish; prior release milestones are not assumed released. Reuse1.6.7 versioned files/backups/audit/budget/health foundations,1.6.9 i18n/three-platform CI,1.6.12 shared UI/onboarding/help/activity centre,1.6.13 analysis/resource/flags/tracing foundations. Refresh against actual task/report IDs at activation.
E03 depends on D05; T02 depends on D05/F03 from1.6.13. I04 explicitly depends on E03 AND E06. E06 is in the text evaluation before1.6.15, later than this milestone: a real ordering conflict. Compatible independent audits/experiments continue; CO-model/CO-viewer integration waits for that recorded prerequisite. Planner must reconcile order without pretending the gate passed.
E03 = EXPERIMENT, I04/T02/T03 = APPROVED IMPLEMENTATION. No automatic WebGPU/media/data engine adoption, data conversion or new security policy. G-GPU/G-MEDIA/G-DATA/G-MIGRATE owner decisions are individually required if relevant; G-TEXT applies if E06 needs a new text engine.
Readiness: shared pure operation descriptors, per-stage precision/colour/alpha, premultiplied alpha/linear target with legacy parity, RoI/halo, checked byte arithmetic and explicit CPU fallback fit the existing SA foundations. Keep renderer platform services behind interfaces, content ids/resolvers not raw paths in core. Extension points: colour transform/config version in cache keys, display transform separate from source/working/output, per-operation backend precision/metadata, reduced-statistics pass for scopes/matching. These are design requirements, not measured capability.
32K out-of-core execution remains Extreme resolution1.8.14; delivery expansion in1.8.13; Dolby Vision/licensed SDKs remain gated/deferred. No new native engine/process to solve a colour feature; E03 must prove existing adapters first. Future studios consume common operations, not a shared runtime.

## Acceptance routing
Full original sources are preserved in source-acceptance.txt; source-hashes.txt records37 source SHA256s. Historical version ranges and release pointers are contextual; current milestone override and explicit future/gate rules win.
| Scoped inventory ID | Draft tasks | Acceptance retained |
|---|---|---|
| K5 |3810-3812|All10 adjustments, four scopes, slider/all reset, split before/after, shared math, HDR order, parity/undo/assistant/persistence|
| K6 |3813-3814|1D/3D .cube<=65, protected Library, bounded parser,0-100 strength, ordering, tetrahedral export, identity/generated samples|
| C1 |3815-3816|RGB/channel editable curves, optional hue-vs-sat, lift/gamma/gain wheels/master, shared LUT math|
| C2 |3817|Luma/RGB waveform, vectorscope/skin line, histogram, post-colour, dock/pop-out, reduced/throttled, pause option|
| C3 |3818|Clip/reference panel-to-scene, Lab statistics or histogram, editable K5, strength, one undo|
| C4 |3819|Correction/LUT/curves/filter/effect checklist, selection/scene/all, named look, Paste Attributes reuse|
| CO-HDR |3820-3822,3830|SDR/HDR integrity, PQ/HLG, wide gamut/high precision, real export parity|
| FMT-1 |3820-3821|10/12-bit4:2:2/4:4:4 where codecs/licences permit, metadata; future delivery remains1.8.13|
| PW-2 |3807-3810,3820-3823,3830-3831|OCIO ACEScg/ACEScct IDT/ODT, ICC still/display, calibration/log detection, shared viewers/secondary display, SDK licence gating, studio parity|
| SF-11 |3824-3825|Fisheye/distortion GoPro/phones/common lenses/manual, aberration/vignette, licensed/user-made profiles|
| SF-12 |3826|Current grade .cube17/33/65 with colour-space metadata and representability limits|
| SF-15 |3809,3827-3829|Licence-checked RAW, existing HEIC/HEIF, exposure/WB/highlights/shadows/profile; originals kept|
| E03,I04,T02,T03 |3807-3810,3820-3823,3830-3831,3839|Status categories, dependencies, measurements, compatibility and gates explicit|

The six original held task texts are additionally embedded VERBATIM in3811,3813,3815,3817,3818,3819. All common original criteria apply to their companion slices: scopes, undo/assistant, old fixtures/defaults, same preview/export, Quick/Advanced/Inspector/context menu, protected media, actual export pixel differences, inspected harness shots, typecheck/full npm test TWICE/build, HANDOFF/CHECKLIST and prep release note. Historical command subject destinations adapt to current commit rules only; no acceptance removed.

## Cross-cutting source routing
- Engine/Image/Scale architecture addenda:3806-3810,3820-3823,3830,3839; one VOR definition per op, per-backend parity, CPU fallback, no unapproved migration. Image VDM/layers/masks remain later; no second studio engine.
- Hardware adaptive: every task binding acceptance;3830/3834/QA measure low-end/CPU/iGPU/vendor paths, lazy lifecycle/budgets and priority; no RT blocking.
- Platform PQ-1..5:3805,3809-3810,3830-3838/QA; diagnostics redacted/local, new formats versioned/atomic/backed-up/newer refused, workers supervised, i18n/help, Windows/Linux/macOS. Linux basic_text refuses protected credentials/data; macOS unsigned beta/no auto-update until signed.
- PQ-6 feedback unchanged; PQ-7 demo3837; PQ-8 refresh3805 FIRST and QA audit:release blocker; PQ-9 benchmark3834 and QA bench:budgets blocker. Budget regression default10% only via documented exception/follow-up policy, never security relaxation.
- Maintainability:3805 MT-6 support review/major-upgrade planning;3832 relevant D-005 debt/security conflict audit (not weakening);3833 flag lifecycle/no recovery fallback removal;3834 trends/health; all tasks MT-5 focus/evidence; QA health:check and FLAKY fail-then-pass tracking. ~15-20% debt target flexible, no invented refactors.
- Creator journeys/QB:3831/3834/3838 and QA; actual save-close-reopen/hash/time/crash/workaround/budget evidence; same-studio regression blocks; unavailable reference comparisons partial/internal/no installs/accounts/purchases.
- Help/codecs: every visible task help+screenshots,3835 COVERAGE/style/links/F1/offline/protected,3838 tutorials; CODEC-LICENSING/notices same codec-change task, no legal conclusions/no default switch.
- Suite principles/SP-2,SP-3/workspaces: all tasks; operation/undo/shared concepts/components, nondestructive actual output+recipe retention; view switching cannot change content or interrupt work.
- Pro workflow: PW-2 here; interchange/rights/cloud/collaboration/production timeline remain their named later milestones.
- UX: every UI task uses shared components/tokens;3836 pseudo-locale, QA keyboard/focus/contrast/reduced motion/Quick-Standard-Pro/detached/DPI; advanced settings never lost. Full RTL later localization milestone.
- RH-1/DR/IR: QA restores rolling and pre-migration encrypted backups and hashes, fixed-seed kill/save/autosave/migration/record/render/backup crash drills and downgrade refusal; prior app rollback never automatic data rollback. Stabilization gets long randomized runs later.
- RH-2 existing plugin threat boundaries unaffected; do not add OFX/plugin/browser-source scope here. RH-3 no cloud implementation; protected E2E storage default, separately authorized processing never mislabelled E2E. RH-4 ledger/original preservation3830/3840/review.
- Owner decisions/breadth/cadence: current RELEASE-MAP and3800 override win; reversed cadence source is historical. Future SF/PW features not scheduled merely because full sources are included.
- Architecture S1/S2/S3 and EN/PL constraints apply in each task; QA evidence must prove affected isolation/recovery, current fallbacks retained. Support/security debt never quarantined.

## Task index
| Prefix | Task | Source IDs | Depends |
|---|---|---|---|
| 3805 | [CO-PQ8](3805-CO-PQ8.md) | PQ-8 MT-6 | QA-1.6.13 |
| 3806 | [CO-audit](3806-CO-audit.md) | RH-4 EN-1 EN-2 | CO-PQ8 |
| 3807 | [CO-E03-cpu](3807-CO-E03-cpu.md) | E03 PW-2 | CO-audit; D05 from 1.6.13 |
| 3808 | [CO-E03-gpu](3808-CO-E03-gpu.md) | E03 PW-2 | CO-E03-cpu |
| 3809 | [CO-icc](3809-CO-icc.md) | PW-2 SF-15 | CO-E03-cpu |
| 3810 | [CO-model](3810-CO-model.md) | I04 K5 C1 CO-HDR | CO-audit; E03 evaluated; E06 from text evaluation before 1.6.15 |
| 3811 | [CO-K5-controls](3811-CO-K5-controls.md) | K5 | CO-model |
| 3812 | [CO-K5-parity](3812-CO-K5-parity.md) | K5 I04 | CO-model; CO-K5-controls |
| 3813 | [CO-K6-parse](3813-CO-K6-parse.md) | K6 | CO-model |
| 3814 | [CO-K6-apply](3814-CO-K6-apply.md) | K6 | CO-K6-parse; CO-K5-parity |
| 3815 | [CO-C1-curves](3815-CO-C1-curves.md) | C1 | CO-K5-parity |
| 3816 | [CO-C1-wheels](3816-CO-C1-wheels.md) | C1 | CO-C1-curves |
| 3817 | [CO-C2-scopes](3817-CO-C2-scopes.md) | C2 | CO-K5-parity; CO-C1-wheels |
| 3818 | [CO-C3-match](3818-CO-C3-match.md) | C3 | CO-C1-wheels |
| 3819 | [CO-C4-look](3819-CO-C4-look.md) | C4 | CO-K6-apply; CO-C1-wheels; ED-PA existing verified |
| 3820 | [CO-HDR-precision](3820-CO-HDR-precision.md) | CO-HDR FMT-1 I04 | CO-K5-parity; CO-E03-gpu |
| 3821 | [CO-HDR-metadata](3821-CO-HDR-metadata.md) | CO-HDR FMT-1 | CO-HDR-precision |
| 3822 | [CO-viewer](3822-CO-viewer.md) | PW-2 I04 CO-HDR | CO-HDR-metadata; CO-icc; E03 evaluated; E06 completed |
| 3823 | [CO-reference-display](3823-CO-reference-display.md) | PW-2 | CO-viewer |
| 3824 | [CO-lens-profiles](3824-CO-lens-profiles.md) | SF-11 | CO-model |
| 3825 | [CO-lens-eval](3825-CO-lens-eval.md) | SF-11 | CO-lens-profiles; CO-K5-parity |
| 3826 | [CO-LUT-export](3826-CO-LUT-export.md) | SF-12 | CO-K6-apply; CO-C1-wheels; CO-viewer |
| 3827 | [CO-RAW](3827-CO-RAW.md) | SF-15 | CO-icc; CO-PQ8 |
| 3828 | [CO-HEIC](3828-CO-HEIC.md) | SF-15 | CO-icc; CO-PQ8 |
| 3829 | [CO-develop](3829-CO-develop.md) | SF-15 | CO-RAW; CO-HEIC; CO-model |
| 3830 | [CO-T02](3830-CO-T02.md) | T02 EN-8 | CO-LUT-export; CO-lens-eval; CO-develop; CO-reference-display; D05,F03 from1.6.13 |
| 3831 | [CO-T03](3831-CO-T03.md) | T03 PW-2 | CO-T02 |
| 3832 | [CO-debt](3832-CO-debt.md) | MT-1 D-005 | CO-audit; CO-T02 |
| 3833 | [CO-flags](3833-CO-flags.md) | MT-3 EN-6 | CO-T03 |
| 3834 | [CO-benchmark](3834-CO-benchmark.md) | QB PQ-9 WJ | CO-T03 |
| 3835 | [CO-help](3835-CO-help.md) | PQ-4 HD-1 HD-3 HD-4 | CO-T03 |
| 3836 | [CO-i18n](3836-CO-i18n.md) | PQ-3 UX | CO-help |
| 3837 | [CO-demo](3837-CO-demo.md) | PQ-7 | CO-help; CO-i18n |
| 3838 | [CO-tutorial](3838-CO-tutorial.md) | HD-2 WJ | CO-demo; CO-T03 |
| 3839 | [CO-readiness](3839-CO-readiness.md) | E03 I04 T02 T03 | CO-T02; CO-T03; CO-flags |
| 3840 | [CO-coverage](3840-CO-coverage.md) | RH-4 | CO-benchmark; CO-tutorial; CO-readiness; CO-debt |
| 3845 | [REVIEW-1.6.14](3845-REVIEW-1.6.14.md) | MT-5 | all activated CO-* tasks |
| 3847 | [QA-1.6.14](3847-QA-1.6.14.md) | QA RH-1 PQ-5 PQ-8 PQ-9 | REVIEW-1.6.14 |
| 3848 | [prep-1.6.14](3848-prep-1.6.14.md) | release | QA-1.6.14 Result done no critical/high |
| 3849 | [R-release-1.6.14](3849-R-release-1.6.14.md) | release | prep-1.6.14; QA-1.6.14 Result done |

## Draft validation boundary
Planning only: structural, source-hash/verbatim, scope/dependency and tracked-clean checks; no app tests/build/hardware runs claimed. No commit because generated planning output is ignored and task forbids any tracked-file edit. Explicit exceptions authorize only task STATE/status, requested report and Lane B log outside draft ownership.

