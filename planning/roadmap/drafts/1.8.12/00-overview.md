# Image design 1.8.12 - DRAFT

Agent: Codex
Result: done (planning only)
Activation: Lane A refresh required; no queue activation, renumbering, engine adoption or publication here.

## Journey status first
Current docs/journeys/J5-photographer-designer.md marks layered design/brand variants/output not yet available as complete stages, not runtime passes. J1 artwork and J2 thumbnail likewise rely on future Image foundations. This plan serves J5.3 layered-design depth, preserves J5.4 brand variants and J5.5 privacy/output, and improves J1 cover artwork/J2 thumbnail/animated graphics. Activation uses then-current real journey/benchmark evidence; no new stage is claimed passing now.

## Numbering and split proposal
Current 5280 PLAN override means Image design 1.8.12; historical Image 1.8.2 and G9-IMG-2 1.8.7 numbers are superseded by milestone names. Assigned draft instruction explicitly requests ids from 528001; these are draft-only sequential ids. Activation ordinarily maps into 5282-5310, REVIEW 5313, QA 5315, prep 5316 and runner release 5317. Never enqueue six-digit drafts without Lane A reconciliation/remapping.

26 task files: 18 implementation/readiness/maintenance, one benchmark/journey, three PQ/onboarding/i18n/demo, four gates. Fourteen user-visible feature slices plus dependency/audit work exceed ~15 implementation tasks, and exceed the map's normal 6-8 feature preference. Propose two user-visible slices; do not enact here:
- A Editable graphic design: typography, paths, styles, guides, vector/SVG, creator-template residuals, mockups, collage (move collage earlier during activation).
- B Precision and delivery: 16/32-bit HDR, print, animated stickers/delivery, pixel art; depends on A and accepted shared colour/text implementation.
Each slice gets its own first PQ-8 refresh, relevant debt/flag work, Image QB/journeys, help/onboarding/i18n/demo and REVIEW/QA/prep/runner gates. No safety acceptance or binary-specific QA is shared away. Existing PLAN permits second-part 5317za/zb prefixes and zw/zx/zy/zz gates. Lane A chooses actual free versions, checks tags/releases/drafts and updates all affected unpublished maps/PLAN/inventory references consistently. No new release/group/engine is created by this proposal, and RELEASE-MAP stays untouched.

## Draft index
| Draft id | Task | Model | Depends |
|---|---|---|---|
| 528001 | PQ8-refresh | sonnet | previous milestone QA |
| 528002 | design-contract-audit | sonnet | 528001 |
| 528003 | advanced-typography | sonnet | 528002; accepted TextSpec and applicable G-TEXT decision |
| 528004 | paths-fills-strokes | sonnet | 528002 |
| 528005 | layer-styles | sonnet | 528004 |
| 528006 | guides-snapping | haiku | 528004 |
| 528007 | vector-booleans-svg | sonnet | 528004;528006 |
| 528008 | creator-template-residuals | haiku | 528003;528005;528006 |
| 528009 | mockups | sonnet | 528004;528005;528008 |
| 528010 | hdr-working-depth | sonnet | 528002; accepted shared colour E03/E06/I04 implementation |
| 528011 | hdr-edit-preview-export | sonnet | 528010;528005 |
| 528012 | print-proof-delivery | sonnet | 528010;528011 |
| 528013 | animated-image-authoring | sonnet | 528002;528003;528005 |
| 528014 | animated-image-delivery | sonnet | 528013 |
| 528015 | collage-grid | haiku | 528004;528006;528008 |
| 528016 | pixel-art | haiku | 528004;528006 |
| 528017 | image-debt | sonnet | 528014 |
| 528018 | flags-health | haiku | 528016;528017 |
| 528019 | image-benchmark-journeys | sonnet | 528008;528009;528012;528014;528015;528016;528017;528018 |
| 528020 | onboarding-help | haiku | 528019 |
| 528021 | i18n-accessibility | haiku | 528020 |
| 528022 | image-demo | haiku | 528020;528021 |
| 528023 | REVIEW-1.8.12 | sonnet | 528019;528020;528021;528022 |
| 528024 | QA-1.8.12 | sonnet | 528023 |
| 528025 | prep-1.8.12 | sonnet | 528024 Result: done; no critical/high |
| 528026 | R-release-1.8.12 | sonnet | 528025;528024 Result: done |

## Acceptance preservation matrix
| Source | Tasks | Concrete scope retained |
|---|---|---|
| IS-3 typography | 528003 | Local font validation; character/paragraph, kerning, text-on-path, shared TextSpec; preserve basic controls |
| IS-3 paths | 528004 | Editable Bezier geometry, fill/stroke/gradient, vector masks |
| IS-3 styles | 528005 | Shadow/glow/bevel/overlay, shared operation/parity |
| IS-3 guides | 528006 | Rulers/guides/snapping, DPI/keyboard/coordinate tests |
| IS-3 SVG; IG-12 | 528007 | Boolean operations, shape builder, rounding, align/distribute, safe SVG round-trip/fidelity report |
| IS-3 templates; IM-1; IG-7 | 528002/528008 | Audit 1.7.3 proof first, fix residual only; covers/banners/overlays/lower thirds; cut-out/outlined text, watch/mobile dark/light real-size and A/B thumbnails; social post/story/carousel splitter/safe margins |
| IM-12 | 528009 | T-shirt/phone/poster/album mockups, perspective, editable sources/licences |
| G9-IMG-2; I04 | 528010/528011 | Real 16/32-bit HDR editing and colour transforms; explicit per-stage capability/SDR preview limits |
| IM-13 | 528012 | ICC CMYK soft-proof, print bleed/crop marks/physical units |
| IM-11 | 528013/528014 | Animated stickers, real GIF/WebP/APNG, Video/Live placement, alpha/timing |
| IG-8 | 528015 | Collage/grid layouts, spacing/borders/selection auto-fill |
| IG-15 | 528016 | Pixel grid/nearest-neighbour/palette/sprite export |
| MT-1/2/3/4/6; PQ-8/9 | 528001/528017/528018/528024 | Support/security/licences, D-002 audit, flags/health/flaky ratchet, audit/budget blockers |
| PQ-4/HD-1..4; PQ-3; PQ-7 | 528020/528021/528022 and every visible task | Current feature help/screenshots, fixture tutorials, offline onboarding, i18n/layout/accessibility, licensed demo |
| QB/WJ/T03/RH-1 | 528019/528024 | Image I1-I6 rerun, real cross-studio save/reopen/hash, update/rollback/soak and actual restore/kill drills |
| SP/PQ/UX/hardware/workspaces; RH-2/3 | Every task binding acceptance; REVIEW/QA enforce | Shared concepts/components, nondestructive derived outputs, encrypted profile ownership, CPU/offline capability, untrusted import/no plugin execution, no new cloud implementation |

25 local sources preserved verbatim in source-acceptance.txt with SHA-256/source paths in source-manifest.json. Applicable source lines remain acceptance, not optional summaries. Historical ordering/version/cadence is overridden as instructed; OWNER-RELEASE-CADENCE says reversed/do not apply. Unrelated future Music/Documents/Connect features in those sources remain with their own milestones; inclusion is not implementation authority. PSD/PSB/generative AI/tracking/propagation/full cross-workspace live-link depth remain later milestones with honest unsupported/frozen behavior here.

## Readiness check and current implementation audit
Inspected src/shared/vor/registry.ts says Stage A description only, unused at render time. src/shared/documents/model.ts says nothing wired to the app. src/shared/colour/policy.ts says types only, 8-bit used today and HDR_PREVIEW_ALLOWED=false. src/main/images.ts uses sharp/protected-buffer services. Existing animatedWebp/HDR tests and docs/CHECKLIST.md records concern existing conversion/rendering, not proof of Image design editing. docs/benchmarks/real-world has README only and no Image result baseline; REAL-WORLD specifies Image I1-I6. No 9/10, tested high-depth editor or platform claim is justified by scaffolds.
I04 adapters depend on accepted E03/E06/shared colour work. T03 is explicit benchmark/QA work. Keep RoI/halo/precision/alpha and per-stage capability extension points, checked RAM/VRAM/disk preflight and proxy preview. No newly measured constraint or new engine was found, so the read-only readiness file stays unchanged. 16K/32K out-of-core executor/cache/writer adoption is separate Extreme resolution gate work. G-GPU/G-DATA/G-MIGRATE/G-MEDIA/G-TEXT/G-DOCS approvals are never inferred from roadmap or prototype success.

## Licensing and evidence gaps
Fonts/templates/mockups/ICC profiles/AI weights and animation/print writers require activation-time licence verification. No GPL/AGPL bundling without review and owner agreement; LGPL dynamic/user-replaceable only. If blocked, retain interface and add DEFERRED-FEATURES entry (feature/reason/unblocker/owner decision), report explicitly; no purchase, silent deletion or FFmpeg-default change. No actual new licence deferral is asserted before audit.
The source assessment https://claude.ai/artifact/CXRjkRRU8v85PXSsQSuvQB returned URL not accessible via web open. Local owner-approved engine/image addenda preserve its summary; activation must recheck/reconcile original assessment before implementation. No contents invented.

## Ownership and planning verification
Current user explicitly assigned Lane B; stale moved-to-lane-A footer does not authorize switching/committing on develop. Only this draft folder plus explicitly requested task STATE/report/log bookkeeping changed. No overlap with current Lane A QA task ownership. Pre-existing dirty planning/CODEX-LOG.md remains untouched.
Assigned Tests: none (planning only). No product test/typecheck/build/hardware run claimed. A structural validator checks 26 full headers, numbered checkpoints, contiguous ids, ordered local dependencies, complete feature ids, release metadata, source snapshot hashes and tracked diff preservation; actual output in planning/reports/PLAN-draft-1.8.12.md.
planning/ is Git-ignored; Must-not-touch says any tracked file. No forced add/commit: local planning deliverables and report/log are the concrete output. No MAP regeneration needed because no source/contract changed. Model field is routing for future activated tasks, not a claim that this Codex planning session ran Sonnet/Haiku.
