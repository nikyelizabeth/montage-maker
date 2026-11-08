# DRAFT 1.7.3 Image for creators

Agent: codex
Status: draft; not queued, implemented or approved for adoption
Base: 2a864d8 (lane-b; clean tracked worktree on entry)

Journey status first: runtime status unknown in this planning task; no journeys or app tests were run. Target J5 RAW develop/retouch, layered design and brand/social export; J2 thumbnail; J1 cover artwork. Gallery also smooths J1/J2/J3/J7 setup. Feature availability never counts as a stage pass.

## Authority and activation

4600-PLAN-1.7.3 breadth-first OVERRIDE selects Image for creators and overrides old 1.8.1 selection/retouch numbers and old start-after-Live restriction for planning ahead. RELEASE-MAP milestone names win over stale numbers (Image design is currently 1.8.12, not old 1.8.7). Licensing-split decision shifts later unpublished numbers when PLAN-1.6.12 activates; this draft does not enact that renumbering. Resolve actual versions and QA IDs at activation. First implementation waits for published Image core and completed shared foundations: AI, colour, effects, compositing, TextSpec, document/link persistence, jobs/resources, i18n/onboarding/help. No assumption these future foundations currently work.

Lane B planning owns only this folder; required task/log/report housekeeping is separately authorized. No tracked code/docs/map, RELEASE-MAP or live queue edits, no commit/force-add of ignored planning. Drafts are Lane A future tasks, requiring exact file ownership audit before activation. Gates use the prescribed 4645/4647/4648/4649 names; PQ support uses 4638..4640 to obey this PLAN range rather than historical ..80 guidance. No task starts from these drafts automatically.

## Size and proposed split (proposal only)

29 implementation/support files +4 gates. Of these, 3 are onboarding/i18n/demo support, leaving26 implementation/maintenance/integration tasks: above ~15. Preserve all scope and propose three independently gated useful slices, to be activated/renumbered by the authorized Lane A planner:

1. Retouch essentials:4605..4613,4621 (10): dependency/readiness, geometric/content selection, standard/custom brushes, clone/heal, local retouch, offline video RGBA, manual adjustment masks. Complete J5 retouch and hand cut-out. Add per-slice help/i18n/demo/integration gates.
2. Advanced photo work:4614..4620,4622 (8): liquify/portrait, perspective/puppet, panorama/HDR/focus merges, AI masks. Preserve licence-deferred adapters and manual alternatives. Add per-slice maintenance/support/QA.
3. Creator deliverables:4623..4630 (8): full shared filters, basic typography, thumbnails/social carousel, cross-studio gallery, debt and parity/journeys. In the split, thumbnail depends on selection-content/manual masks, optionally AI masks when available; dependency should not force an unlicensed model download. Add final support/QA.

Do not present one 26-task release as small by hiding work inside generic checkpoints. Current draft preserves the original single-release gate graph for review; activation MUST decide/apply the split and allocate per-slice QA/support before implementation, with the PLAN's 4649za..zz continuation scheme where appropriate. Do not reuse versions already published; update maps/traceability/queue only in the authorized activation task. No new engine programme proposed.

## Task index and acceptance routing

| Number | Task ID | Source acceptance | Model |
|---|---|---|---|
| 4605 | IMG-PQ8-refresh | PQ-8 / MT-6 | sonnet |
| 4606 | IMG-image-readiness | I04 / T03 / SA1-SA4 | sonnet |
| 4607 | IMG-selection-geometry | IS-2 | haiku |
| 4608 | IMG-selection-content | IS-2 | sonnet |
| 4609 | IMG-brush-core | IS-2 / IM-7 | sonnet |
| 4610 | IMG-brush-custom | IM-7 | sonnet |
| 4611 | IMG-clone-heal | IS-2 | sonnet |
| 4612 | IMG-local-retouch | IS-2 | sonnet |
| 4613 | IMG-video-retouch-offline | IS-2 offline RGBA path | sonnet |
| 4614 | IMG-liquify | IM-5 | sonnet |
| 4615 | IMG-portrait-retouch | IM-5 | sonnet |
| 4616 | IMG-perspective-warp | IM-6 | sonnet |
| 4617 | IMG-puppet-warp | IM-6 | sonnet |
| 4618 | IMG-merge-panorama | IM-10 | sonnet |
| 4619 | IMG-merge-hdr | IM-10 | sonnet |
| 4620 | IMG-merge-focus | IM-10 | sonnet |
| 4621 | IMG-adjustment-masks | IG-1 | sonnet |
| 4622 | IMG-ai-masks | IG-1 | sonnet |
| 4623 | IMG-filters-neighbourhood | G9-IMG-1 | sonnet |
| 4624 | IMG-filters-creative | G9-IMG-1 | sonnet |
| 4625 | IMG-creator-typography | thumbnail typography subset | sonnet |
| 4626 | IMG-thumbnail-maker | IM-1 | haiku |
| 4627 | IMG-social-carousel | IG-7 | haiku |
| 4628 | IMG-project-gallery | SW-8 | haiku |
| 4629 | IMG-image-debt-flags | MT-1 / MT-3 / D-005 | sonnet |
| 4630 | IMG-image-parity-journeys | I04 / T03 / QB / WJ | sonnet |
| 4638 | IMG-image-onboarding-help | PQ-4 / HD-1..4 | haiku |
| 4639 | IMG-image-i18n | PQ-3 | haiku |
| 4640 | IMG-image-demo | PQ-7 | haiku |

Gates:4645 REVIEW (sonnet, independent stage review),4647 QA (sonnet),4648 prep (sonnet),4649 R-release (sonnet, Kind: release, Version:1.7.3). Dependency graph is acyclic and uses task IDs, not assumed historical release numbers. QA includes every task through REVIEW.

IS-2:4607..4613 cover every named selection mode, set operation/refine, mask paint, brush parameter, clone/heal/spot-heal, dodge/burn/blur/sharpen/smudge and offline RGBA requirement. IM-5:4614/4615; IM-6:4616/4617; IM-7:4609/4610; IM-10:4618/4619/4620; IG-1:4621/4622; G9-IMG-1:4623/4624; thumbnail typography:4625; IM-1:4626; IG-7:4627; SW-8:4628. Nothing silently merged out of acceptance. I04/T03:4606/4630 and QA. PQ-8/MT-6:first4605; MT-1/3:4629; PQ-4/HD:each feature plus4638; PQ-3:4639; PQ-7:4640; PQ-5/RH/QB/WJ/PQ-9:all shared clauses and QA. Source snapshots retain full lines, not implementation evidence.

Advanced typography/text-on-path, paths/vector/styles beyond thumbnail outline/shadow/glow, mockups/print/collage/pixel/animated images and full16/32-bit/HDR editing remain Image design. PSD/PSB/OpenRaster fidelity, generative fill/sky replacement and temporal tracking remain their mapped future milestones; HDR merge does not imply full HDR editing. No feature outside current scope is scheduled by a source snapshot.

## Current code and evidence audit

Read docs/MAP.md: source/contract inventory only; unchanged. src/shared/vor/registry.ts explicitly says Stage A description, nothing reads it at render time; current look/blend/transition/text descriptors are reuse points, not the full requested filter set. src/shared/documents/model.ts explicitly says pure validators, not wired to disk/preview/export; image-document kind is not a finished VDM. src/main/images.ts already uses sharp with cache disabled and bounded concurrency plus a worker pool; preserve its protectedPaths ownership and reuse existing I/O instead of declaring a new engine. Scoped filename search found images.ts/clipImage/image-worker; it is not proof of absence of all indirect functionality. Each draft starts by auditing current implementation and tests again at activation.

package.json currently has typecheck/test/build/native/drill/health/map commands. audit:release, bench:budgets and journeys are not currently declared: future prerequisite implementation must provide real commands before release QA. Do not skip them. docs/benchmarks/real-world/README.md records no Image reference measurement; no performance score is invented. DEBT D-005 staging contract conflict is relevant:4629 plus every protected-path task must audit/fail closed. No evidence justifies broad core/UI cycle refactoring here. New flags get owners/retirement criteria; existing compatibility/security fallbacks remain.

## Readiness check and extension points

Fits specialised existing engines and shared pure contracts. Shared colour I04 depends E03/E06 evidence; no new colour implementation. Brush/neighbourhood tiles need bounded halo, warp needs RoI mapping, merges need analysis+bounded output/preflight. Keep safe64-bit dimensions, content-id resolvers, durable outputs+recipes, per-profile encrypted cache and CPU path. Measurements determine tile/memory limits;100MP/200+layer is a required fixture, not a tested claim. No16K/32K executor, GPU sharing, WebGPU replacement or production migration. Extension-point notes live here because ARCHITECTURE-READINESS is outside Lane B ownership;4606 updates its living entries at activation. Separate owner gate approvals are required only for dependent production adoption; compatible independent work continues.

## Licensing and deferral ledger

Sensitive: face/subject/sky/people/object model code AND weights/output rights; panorama/HDR/focus/mesh libraries; brush tips/custom presets; fonts and thumbnail/gallery/demo assets; optional inference/vendor backends; codecs/FFmpeg if changed. None is selected/licensed by this draft. Use verified permissive components where possible; no GPL/AGPL bundle/link without review+owner agreement, LGPL dynamic/replaceable only with obligations, no purchases/legal conclusions. Missing rights keep adapter/interface, hide feature and add DEFERRED-FEATURES record with feature/reason/unblock/owner decision. Actual deferrals: none established by planning; availability/licence unknown is not evidence of approval. Manual masks remain useful without optional AI. Help and release notes must disclose any real deferral.

## Sources, limitations and draft validation

source-acceptance.txt contains26 full local sources; source-manifest.json pins raw bytes/SHA256 and task-index.json allows graph/coverage checks. Includes all20 PLAN approved-source incorporation entries plus architecture/engine/licensing/map/demo additions. Applicable lines bind every task, while future scopes remain unscheduled. External assessment https://claude.ai/artifact/CXRjkRRU8v85PXSsQSuvQB could not be fetched (tool reported inaccessible); local approved engine/image addenda provide the supplied summary. Activation must recover assessment and reconcile any additional acceptance before promotion. This is a source-access limitation, not a fabricated review.

No app, GPU, unit/typecheck/build/hardware or platform pass is claimed. Task says Tests:none (planning only). Validation checks draft structure, unique IDs/numbers, header fields, numbered concrete acceptance, dependency resolution/cycles, gate coverage/ranges, source hashes and unchanged tracked tree. Actual output is in the report. Plans remain draft even when this planning task is Status:done.
