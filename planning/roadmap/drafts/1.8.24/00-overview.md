# 1.8.24 Image AI + interop — DRAFT

Agent: codex
Status: planning complete; not activated queue or implementation evidence.

## Journey status

J5 import/cull, RAW/retouch, layered design, brand variants and private batch export remain partial/not-yet/not-run per current journey evidence. These tasks aim to close or smooth those stages and preserve J1 artwork, J2 thumbnail/edit and J4 graphics/colour. No application test, runtime feature, prerequisite publication or platform support is claimed by drafting.

## Task scope and numbering

30 tasks: 26 implementation/support and four gates. Draft filenames 576001..576030 follow this Lane B assignment. At activation remap against latest PLAN override (5762..5790 implementation; 5793 REVIEW, 5795 QA, 5796 prep, 5797 release), not historical 6101..6199/1.8.4 labels. Nothing here promotes queues or changes RELEASE-MAP.

Tasks are Lane A because image protected storage, model licences, native cameras/plugins, processes and formats exceed low-risk Lane B implementation. Haiku for help/i18n/demo only; sonnet for models/security/format/colour/native/release review and QA. Scope in Owns is a draft candidate boundary; checkpoint 1 must replace it with exact current audited files/symbols/tests. Drafts are not implementation permission.

## Proposed split

Scope exceeds ~15 implementation/support tasks. Propose three independently useful slices, preserving all criteria:

| Slice | User-visible outcome | Draft feature ordinals |
|---|---|---|
| A | Local AI photo workflow | refresh/audit 1–2; subject/enhance/removal/fill 3–6; culling/sky 9–10 |
| B | Repeatable interchange and private delivery | actions/batch 11–12; PSD/PSB/ORA 13–15; modern codecs 16; credentials 21 |
| C | Temporal and camera/filter integration | temporal masks/retouch 7–8; tether design/integration 17–18; conditional .8bf 19–20 |

Each activated slice gets its OWN first PQ-8 dependency refresh, bounded debt/flag review, help/i18n/licence-clean demo/T03 evidence and independent sonnet REVIEW → QA → prep → runner release. Shared support 22–26 and gates 27–30 are release-wide templates to specialize per slice, not a single gate covering untested future parts. Move C2PA earlier if delivery of AI exports requires it; never claim credentials exist before verified implementation. Preserve cross-slice dependency reports and rerun affected integration.

At activation apply approved second-part 5797za/zb/... prefixes and 5797zw/zx/zy/zz gates; reserve further numbering against current map before a third part. This Lane B draft proposes the split only: no version renumbering, new release or task-group authorization is inferred. Authorized activator updates map and subsequent unpublished numbering together, or re-bounds into existing releases without dropping acceptance.

## Acceptance routing

source-acceptance.txt is a complete line-numbered local source ledger; sources/ holds byte-exact originals with source-manifest.json SHA256. All applicable requirements are binding in every task. Explicit future work stays future; historical release numbers never override current milestone names.

| Requirement | Draft task ordinal |
|---|---|
| IS-5 subject/background | 3 |
| IS-5 upscale/denoise/restoration, removal | 4–5 |
| IS-5 temporal masks and retouch | 7–8 |
| IS-5 PSD/PSB/OpenRaster and conditional HEIC | 13–16 |
| IM-4 fill/expand | 6 |
| IM-8 recorded actions and batch | 11–12 |
| IM-9 layered PSD import/export | 13–14 |
| IG-3 sharpness/eyes/exposure/composition suggestions and duplicates | 9 |
| IG-10 editable sky/light/colour replacement | 10 |
| IG-13 C2PA AI steps, optional/off by default for non-AI | 21 |
| IG2-1 USB import/live-view/session/preset | 17–18 |
| IG2-2 AVIF/JXL import and AVIF/JXL/HEIC export | 16 |
| IG2-3 Adobe terms FIRST, isolated .8bf only if permitted | 19–20 |
| PQ-8/MT-6 refresh, support/advisory audit | 1 |
| Readiness/licensing/RH-4 source preservation | 2 |
| I04/T03/QB/WJ/parity/recovery | 26 and QA |
| MT debt/flag/health review | 22 (repeat per activated slice) |
| PQ-4/HD-1/2 onboarding/help/tutorials | 23 plus every feature |
| PQ-3 English extraction/pseudo-locale/logical CSS | 24 |
| PQ-7 licence-clean Help > What's new sample | 25 |

IG2-4 lens correction, IG2-5 retouch extras and GC-1 game capture stay in their own milestones, not duplicated. No PF2 feature newly assigned here. SP1 metadata/grouping, SP2 common concepts, SP3 original/actual-output/recipe preservation, shared workspace lifecycle, hardware, PQ, security/RH-3 and UX apply throughout. Gate tasks retain audit:release, bench:budgets, health:check, qa:ui, journeys, full tests/build, applicable native and actual app evidence.

## Readiness check and evidence

Current src/shared/vor/registry.ts explicitly describes definitions not read at render time. src/shared/documents/model.ts explicitly says pure types/validators, not app wiring. src/main/images.ts is existing still I/O; src/main/models/manager.ts and download.ts are existing model seams. These do not prove Image AI, PSD, C2PA, tether or plugin runtime support. Current real-world results directory has protocol README, no Image benchmark result to claim. Current J5 has no full passing run.

Activation audits the then-current code, prerequisites and results; no redo of already verified work. I04 requires E03/E06 applicable acceptance, and T03 is explicit. Reuse shared colour/render/document/links/jobs/security; no new GPU/media/store/data/process adoption without named recorded owner gate. G-DATA does not authorize converting old files; G-MIGRATE remains separate. S1 per-profile keyed stores/no equality oracle, S2 actual nondeterministic output retention and S3 realistic protected/hidden/decoy/large/incomplete-recording restore fixtures remain acceptance.

Extension points for a later authorized readiness-document update: capability-level PSD/PSB/ORA/codec fidelity; durable output plus recipes; consent-scoped AI input; bounded tiles/temporal windows; tether encrypted-first ingestion and isolated .8bf brokered buffers. Living readiness document is outside Owns and unchanged.

## Conditional licensing

No dependency/model selected or permission asserted. Official current code, weights, output-use, redistribution and SDK terms are checked at execution. No purchase, signature or legal conclusion.

Generative models stay hidden absent output-use rights; user provider route requires per-use consent/cost notice and existing protected processing policy. HEIC/HEVC export defers if rights/patent review unresolved. libgphoto2 only reviewed dynamically linked/user-replaceable LGPL; vendor SDKs conditional. Adobe terms precede host development, and out-of-process .8bf requires permitted terms plus any new-process architecture approval and RH-2 isolation/quarantine. C2PA never invents signer trust/certificates.

Blocked licence functionality keeps interface and gets DEFERRED-FEATURES row (feature/reason/unblock/owner decision) and report; independent work continues. Conditional deferral is not an implementation pass. No actual new legal determination or deferral-register mutation occurs during this draft.

External architecture assessment https://claude.ai/artifact/CXRjkRRU8v85PXSsQSuvQB could not be opened by web tool (not accessible). Approved local engine/image addenda preserve available acceptance; activation retries or records unavailable source, never assumes its contents.

## Manager decisions

Codex decision: this ready Lane B task explicitly authorizes advance planning despite historical implementation publication waits. Implementation still verifies latest done predecessor by current milestone (Image live links/photo motion), published Live prerequisites and all shared foundations. No dependency/publication pass inferred.

Codex decision: draft-only ownership and tracked-edit prohibition override generic commit/map/queue instructions. Only explicitly requested report, task STATE/status and Lane B log are bookkeeping exceptions. Planning files are ignored: no force-add/commit. Entry dirty planning/CODEX-LOG.md and planning/CODEX-TASK.md belong to Lane A and remain untouched.

Debt register D-002 and D-005 overlap image/media safety; task 22 audits touched seam only or records evidence-backed skip. No unrelated audio/UI debt refactor. Repeat bounded health/flags review per activated slice and rebalance capacity from actual evidence. Never remove recovery fallback, weaken a security test or retire a flag without criteria.

No typecheck/product tests/build/native/harness/screenshots required for this planning-only task. Structural/header/dependency/acceptance and snapshot checks verify artifacts only. No source/contract change: no map regeneration necessary. build_draft.py and validate_draft.py are local reproducibility aids, not new product tooling.
