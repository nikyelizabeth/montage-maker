# Image Studio core 1.7.2 - DRAFT

Agent: codex
Status: draft; no queue activation, product implementation or publication.

## Activation and precedence
PLAN override: Image core1.7.2, implementation4505..4540, review4545/QA4547/prep4548/release4549. Overrides old1.8.0/5700 numbers. Later licensing-split decision delegates a +2 shift after Mastering/Combined split to PLAN-1.6.12 activation; do not apply twice. Resolve current milestone names/reports then, including external QA-Live-broadcasting dependency (broadcasting published before implementation). Advance drafting is authorized now.
All generated implementation/gate tasks are future Lane A, not authority for Lane B to implement security/native/migrations. Candidate ownership narrows to current exact files/symbols/commands at activation, including necessary help/map/report files. No queue or RELEASE-MAP change here.

## Split proposal (not an activated new release)
31 implementation/support tasks plus4 gates exceeds ~15. Propose three useful slices, with exact versions assigned only at activation: A editable cover foundation (4505..4518,4520..4522,4527..4528); B scalable design (4519,4523..4524,4530); C photographer workflow (4525..4526). Move accessibility4529 and help/i18n/demo/debt/benchmark4531..4534/4540 into EVERY affected shipping slice, never defer basic help/safety/QA until C. Topologically move dependency prerequisites too (e.g. shared budgets must accompany A, culling fixture may be reduced to A scope then expanded). If A remains oversized, split its compatible foundation checkpoints from exposed cover journey; no incomplete feature advertised.
Each shipping slice needs full review/QA/prep/release, preserve all criteria. At activation refresh from actual completed foundations, assign next free versions, consistently shift later unpublished milestones/PLAN/inventory/map; published numbers never change. Original override reserves4549za..4549zz for follow-on work/gates. This draft does not create a release or update tracked maps.

## Current audit and readiness check
Baseline b4e125b. VOR registry explicitly describes existing preview/FFmpeg ops; plan.ts provides tile/RoI/halo/budget/resume contracts. documents/model.ts explicitly says pure validators, not wired to app. images.ts uses existing sharp worker/media paths. Reusable foundations are not a production VDM/canvas. Existing test/vor.test.ts and documentLinks.test.ts are covering baseline candidates; proposed image tests have NOT run. package scripts include health:check, docs:map:check, typecheck/test/build; audit:release/bench:budgets/journeys absent here and must be activated prerequisites. J1.6/J5 stages are not passing runtime evidence; real-world README explicitly records no reference run.
Design fits CPU-still tiles from start, safe-range dimensions/stride, pull RoI/halo, bounded proxy display, measured memory/VRAM/disk preflight and writer capabilities. I04 needs E03/E06/shared colour evidence; T03 integrated in benchmark/QA. S1 protected per-profile blobs/index/temp/backup/no equality oracle, S2 actual outputs+recipes, S3 realistic hidden/decoy/Combined/large/incomplete-recording restore retained. Keep existing engine/store without scoped production approval. No 16K/32K pipeline or GPU migration implied. Proposed new constraints/extensions belong in contracts/budget tasks; Lane B leaves tracked readiness unchanged.

## Licensing and later scope
AVIF/JPEG XL/HDR encoder, HEIC/RAW, ICC/fonts/templates and model/runtime terms require dated official verification at implementation; no legal conclusion. Licence-blocked formats hidden, adapter retained and DEFERRED-FEATURES record includes reason/unblocker/owner decision. No purchase/signature/install or GPL/AGPL bundle/link without required review/agreement; LGPL dynamic/user-replaceable terms met. Existing FFmpeg/defaults unchanged. Advanced typography/SVG/16-32-bit editing stays Image design; selection/retouch/brush/merges Image for creators; full cross-workspace live editing later; PSD/PSB/OpenRaster documented fidelity Image AI+interop. Basic text/masks/history brush retained here. Still mask never proves tracked/propagated video support.

## Maintenance
PQ8/contracts/private D-005 audit/budgets plus bounded debt/flags review provide flexible15-20% maintenance capacity. D-002/D-003/D-005 candidates rechecked, no quota refactor; no relevant remaining debt may be documented. New flags owner/purpose/retirement; no unsafe recovery-fallback removal. Near-EOL major upgrades separate.

## Acceptance routing
- [4505-IMG-PQ8](4505-IMG-PQ8.md): PQ-8 MT-6; all journeys; depends QA-Live-broadcasting.
- [4506-IMG-contracts](4506-IMG-contracts.md): IS-1 I04 T03; J1.6 J5.1/3/5; depends IMG-PQ8.
- [4507-IMG-vdm](4507-IMG-vdm.md): IS-1 PQ-2 SP-2; J5.3; depends IMG-contracts.
- [4508-IMG-container](4508-IMG-container.md): IS-1 PQ-2 RH-1; J5.3; depends IMG-vdm, IMG-tiles.
- [4509-IMG-private](4509-IMG-private.md): IS-1 D-005 S1/S3; J5.1/3/5; depends IMG-container.
- [4510-IMG-tiles](4510-IMG-tiles.md): IS-1 G9-IMG-3 HW; J5.3; depends IMG-private.
- [4511-IMG-shell](4511-IMG-shell.md): IS-1 UX-6/7; J1.6 J5.3; depends IMG-vdm, IMG-tiles.
- [4512-IMG-layers](4512-IMG-layers.md): IS-1 SP-2; J5.3; depends IMG-tiles, IMG-shell.
- [4513-IMG-text-shapes](4513-IMG-text-shapes.md): IS-1 G-TEXT; J1.6 J5.3; depends IMG-layers.
- [4514-IMG-mask-adjust](4514-IMG-mask-adjust.md): IS-1 SP-2; J5.3; depends IMG-layers.
- [4515-IMG-transform](4515-IMG-transform.md): IS-1 ST-11; J1.6 J5.3; depends IMG-layers.
- [4516-IMG-colour](4516-IMG-colour.md): I04 IM-15; J5.3/4; depends IMG-mask-adjust.
- [4517-IMG-smart](4517-IMG-smart.md): IM-2 SP-3; J5.3; depends IMG-transform, IMG-colour.
- [4518-IMG-history](4518-IMG-history.md): IS-1 IG-11 RH-1; J5.3; depends IMG-container, IMG-layers.
- [4519-IMG-history-brush](4519-IMG-history-brush.md): IG-11; J5.3; depends IMG-history, IMG-tiles.
- [4520-IMG-compare](4520-IMG-compare.md): IG-5; J1.6 J5.3; depends IMG-history, IMG-shell.
- [4521-IMG-export](4521-IMG-export.md): IS-1 IG-14 CL-5; J1.6 J5.5; depends IMG-colour, IMG-transform, IMG-private.
- [4522-IMG-metadata](4522-IMG-metadata.md): IG-6 SP-1; J5.5; depends IMG-export.
- [4523-IMG-artboards](4523-IMG-artboards.md): IM-3; J5.3/5; depends IMG-export, IMG-metadata.
- [4524-IMG-comps](4524-IMG-comps.md): IM-14; J5.3; depends IMG-history.
- [4525-IMG-culling](4525-IMG-culling.md): IG-2 SP-1; J5.1; depends IMG-private, IMG-shell.
- [4526-IMG-sync](4526-IMG-sync.md): IG-4; J5.5; depends IMG-smart, IMG-export.
- [4527-IMG-send-quick](4527-IMG-send-quick.md): ST-11 CX-5 IS-1; J1.6 J5.1/3/5; depends IMG-shell, IMG-smart, IMG-metadata.
- [4528-IMG-keymaps](4528-IMG-keymaps.md): G9-IMG-4 UX-1; J1.6 J5.1/3; depends IMG-shell.
- [4529-IMG-accessibility](4529-IMG-accessibility.md): UX-10; J1.6 J5.1/3/5; depends IMG-layers, IMG-artboards, IMG-culling, IMG-keymaps.
- [4530-IMG-budgets](4530-IMG-budgets.md): G9-IMG-3 UX-9 PQ-9; J5.1/3/5; depends IMG-tiles, IMG-artboards, IMG-culling.
- [4531-IMG-debt-flags](4531-IMG-debt-flags.md): MT-1..5; all image journeys; depends IMG-contracts, IMG-budgets.
- [4532-IMG-help](4532-IMG-help.md): PQ-4 HD-1..5; J1.6 J5.1/3/5; depends IMG-send-quick, IMG-artboards, IMG-culling.
- [4533-IMG-i18n](4533-IMG-i18n.md): PQ-3; J1.6 J5; depends IMG-help, IMG-accessibility.
- [4534-IMG-demo](4534-IMG-demo.md): PQ-7; J1.6 J5.3/5; depends IMG-help, IMG-metadata, IMG-comps.
- [4540-IMG-benchmark-journeys](4540-IMG-benchmark-journeys.md): QB WJ T03; J1.6 J5; depends IMG-budgets, IMG-sync, IMG-compare, IMG-history-brush, IMG-demo, IMG-i18n, IMG-debt-flags.

IS-1 complete core layer tree/native/encrypted recovery/export/Library/Edit integration; IM-2/3/14/15; IG-2/4/5/6/11/14; ST-11/CX-5; G9-IMG-3/4; I04/T03 all explicitly routed. PQ-1/2/3/4/5/7/8/9, HD/CL, MT/DR/IR, SP/UX/WJ/QB and RH-1..3 remain binding feature/gate acceptance. Original layer/mask/alpha/undo/save/colour/parity/100MP/200+ layers/link/cycle/profile/crash/live-safe capability refusal fixtures go to QA; animated-mask/live budgets apply to affected shared paths, no new temporal feature implied.
source-acceptance.txt freezes all PLAN named addenda plus readiness/programme/map/licensing policy with hashes. Every applicable original line remains acceptance; future/deferred scope not activated. External Claude assessment URL returned not accessible from web tool; no unseen acceptance/approval inferred. Available local owner-approved Image/architecture addenda used; activation must reconcile any additional assessment criteria before mutation.

## Planning validation and handoff
Check required headers, numeric range/unique IDs, numbered done-when checkpoints, internal dependency graph and gate models/filenames. No product tests/build/hardware needed: task Tests:none, ignored planning artifacts only. No source/contracts changed, map regeneration unnecessary. All artifacts ignored by Git. Task Must-not-touch:any tracked file overrides generic commit rule: do not force-add ignored drafts or fabricate SHA; Output:none, baseline recorded. STATE/status/report/log explicitly authorized bookkeeping. No runtime/benchmark/quality score claimed.

Review explicitly depends on every implementation/support draft, including standalone basic text; activation may not infer coverage solely from the benchmark task dependency closure.
