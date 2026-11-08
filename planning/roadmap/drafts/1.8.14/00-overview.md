# DRAFT 1.8.14 - Extreme resolution (16K/32K offline)
Agent: Codex
Result: draft planning complete; no implementation or gate approval claimed.

## Journey status first
J4 stage7 deliverables/QC and J5 stage5 batch export gain offline extreme-resolution variants only after successful execution evidence. Existing journey files say partial/not-yet, not runtime passes. No journey was run for this planning task. Preserve all currently passing stages.

## Authority and activation
Task PLAN-draft-1.8.14 owns this draft only. No queue promotion, tracked edits, engine adoption or publishing. Current PLAN breadth-first override selects this milestone and review/QA/prep/release prefixes 5393/5395/5396/5397; active lane-B task expressly selects implementation numbering from 536001. Older 3699z / 1.6.13 examples in PLAN are superseded. Lane A activation must map these draft prefixes to the then-current permitted queue range, refresh exact paths/dependencies and versions against RELEASE-MAP (including the approved two-version shift when activated); do not rename published versions. The moved-to-develop note is historical; this session is explicitly Lane B. Planning files are ignored, so no forced commit of them or unrelated tracked change.

The feasibility task runs first. PQ-8 is the FIRST implementation task after measured go. All implementation is conditional on feasibility success; no-go records why and needed owner decision then stops this dependent line. Existing-architecture approved feature work proceeds without asking owner again. A NEW engine/process/store/security policy or production migration requires its explicit G-DATA/G-MIGRATE/G-MEDIA/G-GPU decision; no self-approval. EXR licence deferral does not block safe TIFF/PNG delivery.

## Audit and readiness check (local source, not runtime evidence)
- src/shared/vor/plan.ts: Stage A description only; existing RenderPlan/PictureFormat, mulSafe/addSafe, haloOf/inputRegion/tileGrid/tileFor, capabilityIssues/preflight and ResumeManifest/pendingUnits. Extend, do not rebuild. inputRegion currently returns whole-frame for global statistics and does not invert geometric transforms; strength-scaled halo is explicitly a placeholder; tileFor uses 4 bytes/pixel; preflight labels itself estimated; manifest is format/pure helpers, not durable execution.
- src/shared/vor/registry.ts: per-pixel, neighbourhood, geometric and whole-frame text declarations exist; FFmpeg/preview implementations are not a tile executor. Whole-frame text canvas is a concrete unsupported-size risk.
- src/shared/outputLimits.ts: RES_MAX=8192, hardware H.264 side=4096. Keep video codec/encoder limits distinct from canvas/still/preview limits; do not assert current vendor maxima from stale docs.
- src/main/images.ts: sharp caches disabled, protectedBuffer held in memory, pipeline limitInputPixels=0x3fff*0x3fff. A region API does not prove bounded decode memory, especially protected inputs; refuse unsupported protected paths.
- src/shared/extract.ts lines103/537: maxSize<=16384. Review only if changed journey uses it; do not globally raise it.
- docs/CHECKLIST.md search tile/32K/halo: scene-shot thumbnails exist, no execution evidence for offline 32K. docs/benchmarks/real-world contains only README; no Image/Video reference run to invent. Re-read latest results on activation.
- Architecture readiness separates theoretical/planned/tested; frame/disk arithmetic is not a measurement. Feasibility must measure RAM/VRAM/disk/encoder limits on named hardware. Existing CPU path remains usable; proxy editing, region reads and streamed output are mandatory. No real-time 32K claim.
- I04: reuse shared approved colour transforms, verify E03/E06 prerequisites; no duplicate colour engine. T03: parity/journeys/recovery/update rollback at task536013 and QA. No new architecture programme or migration scheduled.

## Size and proposed split (not activated here)
15 pre-gate drafts = 1 feasibility, 1 PQ-8, 11 feature/verification slices, 1 debt/flags and 1 help/demo. This is riskier than a normal 6-8 feature release even though it is not >15 implementation tasks. Recommend two user-visible slices at Lane A activation: A = feasibility, dependency hygiene, preflight/RoI/cache/executor, TIFF + necessary proxy/UI/parity/help/debt and full gates; B = PNG sequences, optional EXR and resumable render completion, with its own dependency refresh, UI/help/demo/parity and full gates. A must hide resume/sequence controls until real, and retain safe interruption cleanup; B preserves every deferred criterion. The current unsplit drafts retain ALL scope. Manager can instead retain one milestone after measured estimates. Do not alter RELEASE-MAP/queues from Lane B; if approved split is activated, use PLAN second-part prefixes5397za...5397zz and shift only unpublished versions consistently. No automatic extra release created here.

## Source preservation and coverage routing
source-acceptance.txt preserves all20 complete source files verbatim; sources.json supplies byte hashes and line counts. All applicable cross-cutting lines are acceptance, historical numbers resolved by milestone; unrelated future features remain deferred. No old K/E/A inventory feature is reassigned to this RES-32K milestone, so no queue-hold feature is paraphrased/replaced.

| Source requirement | Draft coverage |
|---|---|
| RES-32K / RH-4 / readiness seven stages, hardware go/no-go | 536001,536003; all later tasks conditional |
| tiled plan; six op classes; geometric RoI/halo; bounded CPU/fallback | 536004,536006 |
| content/version keyed out-of-core cache; protected profile isolation | 536005,536010,5393,5395 |
| tiled TIFF/BigTIFF, PNG sequences, optional licence-clean EXR | 536007,536008,536009 |
| RAM/VRAM/disk and compressed alternatives; safe byte arithmetic | 536001,536003,536006-536010 |
| resumable jobs, actual outputs/recipes retained, nondestructive sources | 536005,536008,536010 |
| proxies/tile pyramids; seven separate capability stages; encoder limits | 536003,536011,536012 |
| readiness exact quality tolerances, seams, alpha, colour, HDR, temporal/AI when supported | 536013,5395 |
| hardware-adaptive + scale/formats/AI | 536001,536003-536006,536011,536013; no new AI models or SDK bundling |
| PQ-8/MT-6 deps, official support/security status, licences | 536002,5395; major upgrades separately planned if needed |
| PQ-9/QB metrics and same-studio regression ratchet | 536001,536013,5395; no fabricated reference scores |
| MT debt/flags/human recovery guide; D-002,D-005 | 536014; D-005 is constraint audit, never relaxation |
| PQ-3/4/7, HD-1/2/3/4/5, WJ journey reporting/tutorial/demo | 536011,536012,536015,5395 |
| UX/SP shared components, concepts, nondestructive edits/recipes and metadata | all; UI536011/536012,536015, QA |
| workspace switching preserves all content/jobs; video-only lazy audio | all; 536006,536011,5395 |
| PQ-1/2/5, MT DR/IR, RH-1 versioned data, backups/restore/crash/rollback, three platforms | all; 536010,5395-5397 |
| RH-2 untrusted plugin boundaries, RH-3 exact cloud encryption modes | no plugin/cloud scope; unchanged boundaries preserved, no offloading/upload introduced |
| licensing split, CL-5 notices, proprietary-safe policy and deferral | 536002,536007-536009,5393-5397 |
| suite/directive/decisions/breadth-first/reorder/cadence historical rules | shared acceptance + activation reconciliation; no published renumber or stable edits |

## Ordered draft files
- 536001-feasibility.md
- 536002-deps.md
- 536003-preflight.md
- 536004-roi.md
- 536005-cache.md
- 536006-executor.md
- 536007-tiff.md
- 536008-png-sequences.md
- 536009-exr-licence-gate.md
- 536010-resume.md
- 536011-proxies.md
- 536012-delivery-ui.md
- 536013-parity.md
- 536014-debt-flags.md
- 536015-help-demo.md
- 5393-REVIEW-1.8.14.md
- 5395-QA-1.8.14.md
- 5396-prep-1.8.14.md
- 5397-R-release-1.8.14.md
