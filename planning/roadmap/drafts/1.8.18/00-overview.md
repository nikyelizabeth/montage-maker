# 1.8.18 motion tracking and privacy redaction - DRAFT

Agent: codex
Result: done (planning only; no implementation or passing journey claimed)
Activation: Lane A must refresh against current code, release map, completed prerequisites and queue before promotion.
Source PLAN: planning/queue/5520-PLAN-1.8.18.md. Nothing in planning/queue or queue-b is changed.
Draft numbering: 552001..552020 per Lane B assignment. At activation allocate implementation filenames inside 5522..5550, review 5553, QA 5555, prep 5556, release 5557. Draft IDs are not activated queue filenames.

## Journey status first
No journey run in this planning task. J2/J7 documents currently say complete journey not run; tracking/privacy smooth J2 screen recording/edit/publish stages2/3/8 and J7 annotated capture/edit stages2/3; PF2-8 also supports J4 colour/sound/titles/delivery and J5 design. Availability is not a pass. Help/tutorial tasks must update exact newly possible stages from real runs.

## Scope coverage and bounded task list
Each implementation task is a 1-3h slice, not a claim the whole feature fits that estimate. Activation must further split any task exceeding it, preserve every criterion, and avoid overlapping ownership with active work.
- 552001-PQ8-refresh.md: PQ-8, MT-6; protects all journeys. Depends: none.
- 552002-tracking-contract-audit.md: All four inventory rows; J2 stages2/3/8, J7 stages2/3, J4 delivery. Depends: PQ8-refresh.
- 552003-subject-contract.md: PF2-8; J2 stage3/J4 editorial. Depends: tracking-contract-audit.
- 552004-point-tracking.md: NF-4 point fixtures; J2/J7 edit stage. Depends: subject-contract.
- 552005-planar-tracking.md: NF-4 planar/manual correction; J4 editorial. Depends: point-tracking.
- 552006-tracked-attachments.md: NF-4 attachments; J2/J7 stage3/J4 titles. Depends: planar-tracking.
- 552007-local-detection.md: NF-5 detection; CP-7 taxonomy; J2/J7 privacy. Depends: point-tracking.
- 552008-reviewed-redaction.md: NF-5 tracked redaction/report/mandatory export review; J2 stage8/J4 delivery. Depends: tracked-attachments, local-detection.
- 552009-capture-redaction.md: CP-7; J2 stage2/J7 stage2. Depends: reviewed-redaction.
- 552010-subject-visual-consumers.md: PF2-8 visual/colour/subject-background; J4 colour/J5 design. Depends: tracked-attachments.
- 552011-subject-timed-consumers.md: PF2-8 captions/audio cues/attach-anything supported targets; J2 stage3/J4 sound. Depends: subject-visual-consumers.
- 552012-protected-analysis-regression.md: D-005, T03, NF-4/5 and CP-7/PF2-8 privacy. Depends: capture-redaction, subject-timed-consumers.
- 552013-tracking-maintenance.md: MT-1/3/4/5; protects all journeys. Depends: protected-analysis-regression.
- 552014-tracking-help-onboarding.md: PQ-4, HD-1..5; J2/J7 privacy journeys. Depends: tracking-maintenance.
- 552015-tracking-i18n.md: PQ-3, UX/SP-2; all affected journeys. Depends: tracking-help-onboarding.
- 552016-tracking-demo.md: PQ-7; J2/J7/J4 tutorial fixtures. Depends: tracking-i18n.
- 552017-REVIEW-1.8.18.md: security-first independent release review.
- 552018-QA-1.8.18.md: whole-stage QA, T03, RH-1, platform/UX/journey/benchmark gates.
- 552019-prep-1.8.18.md: gated notes/version/artifacts.
- 552020-R-release-1.8.18.md: runner release only.

| Inventory/source requirement | Draft coverage |
|---|---|
| NF-4 point + planar targets, manual corrections, per-clip cache, title/sticker/mask/effect/blur attachment, preview/export match, encrypted tracking | 552003..552006; 552012; QA |
| NF-5 optional local faces/plates/text, tracked blur/pixelate, review before export, redaction report, recorded precision/recall, no cloud/encrypted analysis | 552007..552008; 552012; QA |
| CP-7 emails/password fields/card-like numbers/faces/notifications/toasts, proposed blurs reviewed before saving, NF-5 reuse, CC-6 permission/indicator/Stop/DRM/encrypted buffer/platform limits | 552007..552009; 552012; QA |
| PF2-8 one subject entity, identity group/masks/track refs, reusable effects/masks/captions/audio cues/graphics/colour, attach-anything through existing supported target types, subject/background separation, originals/consent/licence/isolation | 552003, 552006, 552010..552012; QA |
| PQ-8 first; support status/major-upgrade planning MT-6 | 552001; review/QA |
| PQ-2 atomic versioned formats, backup/refusal/unknown retention; S1 encrypted scoped store/S2 actual derived output/S3 realistic failure fixtures | 552003; every affected task; 552012; QA |
| I04 colour pipeline reuse, dependencies E03/E06 and applicable adoption gates | 552010; QA; no replacement authorized |
| T03 journeys/update/format rollback/soaks, RH-1 restores/crash drills | 552012; QA |
| PQ-3 strings/pseudo-locale, PQ-4 onboarding/HD-1/2 help/tutorials, PQ-7 demo | feature task pages plus 552014..552016; QA |
| MT-1 debt/MT-3 flags/MT-4 flaky; UX/SP-2; WJ/QB hardware/platform budgets | 552013; shared acceptance in every task; QA |

All applicable source requirements are preserved verbatim in source-acceptance.txt; shared rules apply in every task and gate, not only their primary mapping above. Unrelated/future rows in whole addenda are context, not newly scheduled scope. No OLD feature IDs are in the four-row scope, so no held OLD task is replaced or rewritten. X1-X5 remain upstream, not reimplemented.

## Proposed split (not activated or renumbered)
There are 16 implementation/support tasks plus four gates; 10 core tasks precede integration/debt/help/i18n/demo. This exceeds the Lane B approximately15 threshold and the PLAN's risk/approximately8-feature guidance. Propose two independently useful slices:
1. Motion tracking + unified subject attachments (552001..552006, 552010..552011) with relevant security/integration, help/i18n/demo and its own review/QA/prep/release.
2. Local privacy detection + mandatory review + capture redaction (552007..552009) with the same applicable support/gates, depending on slice1.
Activation planner must duplicate bounded support/gates per slice, preserve all criteria, use PLAN split suffix range 5557za..5557zz if appropriate and consistently update later unpublished map/PLAN references. This draft does not authorize a new engine or new milestone, assign a second version or edit RELEASE-MAP. Current 1.6.12 split decision shifts later numbers only when activated; reconcile by milestone at activation, never guess a new version here.

## Current-code audit (2026-11-07; source evidence, not runtime verification)
At ec2978a, rg -n -i 'planar|motion.track|redaction|subjectId|trackPoint' src test finds diagnostics logRedact/redactUrl, planar RGB tensor conversion and KeyframeLane local selection subjectId; these are not NF-4/5 or PF2-8. No dedicated feature implementation was identified by this search, not a proof none can exist under another name.
- src/shared/montage/keyframes.ts, renderer store/keyframeEdits.ts and KeyframeLane.tsx are reusable correction/undo UI candidates.
- src/shared/vor/registry.ts explicitly says Stage A description only; no render-time adoption is inferred. Existing preview/compositor and main render paths must both be extended through actual current adapters.
- src/main/index/ortRuntime.ts has pinned verification and bounded WASM CPU loading (loadOrtRuntime/ortThreads); reuse model manager, never assume GPU/detector weights already available.
- src/main/jobs.ts, privateRender.ts and shared/jobs.ts are existing job/protected-render candidates. Shared analysis cache/compositing/capture planned predecessors require activation evidence; this draft does not create second implementations while they are pending.
- Inventory rows124/125/296/406 are planned, evidence none. CHECKLIST does not verify these features; ROADMAP has historical version references. Current milestone PLAN/RELEASE-MAP override those.
- docs/benchmarks/real-world contains README only: no measured benchmark score to prioritize from. J2/J7 are availability audits, not passing journeys.
Read docs/MAP.md plus shared/main/renderer module READMEs; no code/contract changes in this task, so map regeneration is unnecessary. Existing test candidates are keyframes/timebase/vor/ortRuntime/privateRender; new tests are specified acceptance, not alleged passing files.

## Readiness, dependencies and extension points
Fits existing specialised engines and thin core: source-time stable refs, proxy-to-source mapping, resource-bounded local CPU/offline analysis, recipes/versioned cache, subject refs and registry operations. No new engine/store/process/GPU adoption. Prerequisites by milestone: shared AI/model manager/analysis cache, effects/motion, colour I04 (E03/E06), compositing/masks, capture core/depth with recorded G-CAPTURE if affected, captions/audio cue/relationship graph and current project versioning. Activation resolves current task IDs/SHAs for each before dependent mutation; missing prerequisite means waiting for that line only.
Larger needs such as GPU acceleration/32K tile execution/media-service replacement stay behind their existing gates; no production adoption inferred. Logical coordinate/time mapping and bounded analysis are extension points now. I04 is reuse/transform parity here; T03 is concrete integration work. Readiness constraints are recorded here rather than writing outside Lane B Owns.

## Licensing and deferrals
Detector algorithms, inference runtime, weights and fixture assets require separate recorded proprietary-distribution-compatible terms and pinned integrity. No licence-sensitive library/model selected or downloaded in planning. If no licensable detector exists, retain adapter/interface and manual tracking/redaction; explicitly defer the automated class with reason/unblock/owner decision in DEFERRED-FEATURES at activation. Never silently claim CP-7/NF-5 complete with missing classes. No GPL/AGPL product code without review and owner agreement; LGPL dynamic/replaceable only. No purchases, legal conclusions or export default/FFmpeg changes.

## Decisions and handoff
Codex decision: specific LANE B branch/Owns instructions override historical 'Moved from lane B / commit on develop' note. Planning-only files stay ignored and uncommitted per PLAN; never force-add or change tracked files. Report/task Status/STATE/log are the explicit metadata exceptions requested by task. Pre-existing dirty tracked paths remain untouched. Model haiku for docs/UI-text tooling, sonnet for protected analysis/model/format/native/release/REVIEW/QA risks. No review agent is invoked to write this low-risk draft; future significant-risk design/stage reviews are explicit.

