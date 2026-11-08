# Documents core 1.6.18 DRAFT

Agent: codex
Status: draft; not an executable queue
Baseline: 57290b8 on lane-b, clean tracked tree on entry. No product implementation/tests claimed.

Journey status first: no new stage verified by this planning task. Targets J2 planning, J6 script/versions and J7 lesson document, supporting J1 lyrics/arranger and J3 outline; refresh actual journey evidence at activation.

## Authority / core scope
4200 PLAN override wins: 4205..4240 features, 4245 review, 4247 QA, 4248 prep, 4249 runner release. Current RELEASE-MAP milestone names override historical numbers: Documents depth is **1.8.16**, not stale 1.8.10 in PLAN prose. Core DOC-1..7, DC-1/2/3/4/6/9, DO-3/4, MU-1, G9-DOC-1/4; also SW-1/2 and PW-3 core preflight. Full source-acceptance.txt lines are binding where applicable, not permission to activate future work.
Deferred by current milestone: DC-8/10/12/13/14, DO-5a/9/10/12/13/14, MU-6, G9-DOC-2/3 to Documents depth 1.8.16. No OCR/full DOCX fidelity/collaboration/delivery QC here. DC-3 syllable timing remains later. AI dictation/table read/grammar/translation are predecessor 1.6.13 work, not rebuilt.

## Audit (source inspection, not a test pass)
docs/MAP.md has one shared documents module. src/shared/documents/model.ts supplies document/link kinds, implicit legacy video document, cycle refusal, protected/profile access statuses, cache identity/staleness, undo ownership, standalone/package/relink helpers. Extend, never replace; this is not a rich-text editor or adopted data store.
test/documentLinks.test.ts covers pure helpers. documentRecordingLifetime.test.ts protects document/recording lifecycle, not a Documents editor. Neither run in planning task. ScriptDialog.tsx uses montage parseSrt/splitScript/scriptCues and store text commands; preserve existing video scripts/captions. Filename audit found no Documents editor/PDF/backlink implementation; re-audit newer activation tree. CHECKLIST historic unchecked roadmap is not implementation evidence.
docs/benchmarks/documents-model-decision.md absent: require E07/editor decision and separate pagination/PDF result from PLAN 4199y0 before G-DOCS adoption. ProseMirror candidate is not an approval. Feature inventory aggregate DOC-1..7 gives workspace/tree, TXT/MD, tabs/autosave/recovery/find/replace/spellcheck, read-only viewers, attachments, encryption and AI permission. Depth-row stale version cells do not override scope. Exact core inventory rows preserved in inventory-acceptance.csv.

## Unreleased dependencies / readiness
Explicit predecessors: PQ-1/2/8/9 diagnostics/versioning/restore from 1.6.7; chord pads/scale lock 1.6.8, arrangement/song 1.6.9; Combined/lyrics/shared UX/help/onboarding 1.6.12; AI permission/providers/asset graph/search/i18n/data contracts 1.6.13; shared colour I04/E03 1.6.14; E06/TextSpec evaluation before 1.6.15; SW-10 markers 1.6.16; suite navigation 1.6.17; E07/G-DOCS editor and pagination evaluation before 1.6.18. None assumed completed; first implementation follows prior QA.
Readiness check: thin shared-TS operation bridge, stable node/link ids, current profile storage and bounded paging/indexing fit targets. Documents content only through operation authority, no editor-private persistence. I04 studio extension and T03 integration are APPROVED IMPLEMENTATION. E07 is EXPERIMENT predecessor. I07 is programme PRODUCTION MIGRATION: activation requires recorded G-DOCS scope and G-MIGRATE for existing data. M02 extension fixture-only APPROVED IMPLEMENTATION; M03 restore EXPERIMENT. New store adoption requires G-DATA, conversion G-MIGRATE; absent approval existing stores stay authoritative. No new programme/engine/process/collaboration. S1 keyed per-profile domains/no equality oracle, S2 stored actual AI output/recipes, S3 large/protected/hidden/decoy/incomplete-recording kill/restore/rollback mandatory. Record extension points here because readiness source is outside ownership.

## Complete core routing
Each task has numbered audit/delivery/verification checkpoints; narrow exact Owns/tests at activation. Each checkpoint 1-3h, split larger work before starting, never treat architecture estimate as single task.

| Draft file | Preserved acceptance |
|---|---|
| 4205-DOC18-PQ8-refresh.md | PQ-8 MT-6 EN-10 |
| 4206-DOC18-contract-readiness.md | DOC-1..7 E07/I07 |
| 4207-DOC18-document-storage.md | DOC-6 PQ-2 S1 |
| 4208-DOC18-editor-transactions.md | DOC-2 I07 bridge |
| 4209-DOC18-workspace-tree.md | DOC-1 UX-6 |
| 4210-DOC18-txt-markdown.md | DOC-2 |
| 4211-DOC18-tabs-edit-tools.md | DOC-3 |
| 4212-DOC18-autosave-recovery.md | DOC-3 I07 recovery |
| 4213-DOC18-safe-viewers.md | DOC-4 |
| 4214-DOC18-attachments.md | DOC-5 |
| 4215-DOC18-ai-send.md | DOC-7 |
| 4216-DOC18-screenplay.md | DC-1 |
| 4217-DOC18-timecode-links.md | DC-2 |
| 4218-DOC18-lyrics-timing.md | DC-3 |
| 4219-DOC18-speaking-outline.md | DC-4 DC-6 |
| 4220-DOC18-backlinks.md | DO-3 |
| 4221-DOC18-task-lists.md | DO-4 |
| 4222-DOC18-versions.md | DC-9 |
| 4223-DOC18-chord-section-model.md | MU-1 model |
| 4224-DOC18-arranger-operations.md | MU-1 arranger |
| 4225-DOC18-pdf-annotate.md | G9-DOC-1 annotations |
| 4226-DOC18-pdf-forms-sign.md | G9-DOC-1 forms/sign |
| 4227-DOC18-time-machine-checkpoints.md | SW-1 checkpoints |
| 4228-DOC18-time-machine-compare.md | SW-1 SP-3 |
| 4229-DOC18-health-check.md | SW-2 PW-3 core |
| 4230-DOC18-migration-fixtures.md | M02 APPROVED IMPLEMENTATION fixture-only |
| 4231-DOC18-restore-drills.md | M03 EXPERIMENT RH-1 S3 |
| 4232-DOC18-colour-text-integration.md | I04 APPROVED IMPLEMENTATION |
| 4233-DOC18-large-document-budget.md | G9-DOC-4 UX-9 |
| 4234-DOC18-accessibility.md | UX-10 UX-6 |
| 4235-DOC18-onboarding-help.md | PQ-4 HD-1/3/4 |
| 4236-DOC18-i18n.md | PQ-3 |
| 4237-DOC18-demo-tutorials.md | PQ-7 HD-2 WJ |
| 4238-DOC18-benchmark.md | QB Documents |
| 4239-DOC18-debt-flags.md | MT-1/2/3/4 |
| 4240-DOC18-journey-integration.md | T03 APPROVED IMPLEMENTATION |
| 4245-REVIEW-1.6.18.md | independent whole release/source/security review |
| 4247-QA-1.6.18.md | full safety/platform/UX/benchmark/journey/recovery gate |
| 4248-prep-1.6.18.md | exact candidate/artifacts/upgrade/notes |
| 4249-R-release-1.6.18.md | runner-only publishing |

## Size / split proposal (no live renumbering)
36 implementation/support drafts plus 4 gates exceed preferred 6-8 feature tasks. Proposed user-visible slices: A secure standalone/project TXT/MD editor/viewers/recovery; B screenplay/outline/timecode/lyrics/backlinks/tasks; C chord arranger/PDF tools; D project history/health/integration. Every published slice must repeat PQ-8/help/i18n/demo/tutorial/benchmark and full review/QA/prep/runner gates. Lane A must refresh/split against actual predecessor outputs and update all unpublished maps consistently within its authority before activation. No release version assigned, queue promoted or source changed by this draft. No giant unchecked release authorized.
MT-1: D-001..006 offer no Documents-specific cleanup evidence, so 4239 audits measured integration debt or records justified skip rather than unrelated refactor. MT-6 first task dates support/advisory audit and separately plans major upgrade if needed. MT-3 flags require safe read/export retirement, no recovery fallback removed. Cross-platform gaps labelled, never fabricated; no critical/high safety gap accepted as pass.

## Verbatim source ledger
Full texts preserved including future/deferred lines (scope above controls activation):
- `planning/roadmap/ADDENDUM-CREATOR-JOURNEYS-2026-11-06.txt` SHA256 `866e9f2d1178e0389f86b2e9f60c80ce4c656b24cb855df2b0f9420c01ad6ca9`
- `planning/roadmap/ADDENDUM-DOCS-IMAGE-2026-11-06.txt` SHA256 `86b2a5574ec4d8df87fdefb29145cae639788d12a09efa947531e05ada010aff`
- `planning/roadmap/ADDENDUM-DOCS-PLUS-2026-11-06.txt` SHA256 `523ef7105605fd307d9abaed6962e88808c933214c66768dfdfc1b2dbf29c419`
- `planning/roadmap/ADDENDUM-ENGINE-GAPS-2026-11-06.txt` SHA256 `7a71d0c565eef1851ce883867bd6ac47874fad4e3a8030529f6ccaff435f6665`
- `planning/roadmap/ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt` SHA256 `9c78926d4f55af251ceb281244f5a9c73c24783426373681ae473bb535fe9b58`
- `planning/roadmap/ADDENDUM-HELP-AND-CODECS-2026-11-06.txt` SHA256 `0292f9eddc4b279d650f0620f2843be3b0a0bfc7670cf448cad965b791c52489`
- `planning/roadmap/ADDENDUM-MAINTAINABILITY-2026-11-06.txt` SHA256 `53015d4a80ccaf97fc6bc724e9f9993ef46dee9ada871bf98975160403e09150`
- `planning/roadmap/ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt` SHA256 `4e59362e084e6f8b98ca21f69e1d1a7a85cace2cf6fe68499a1f784f74e7b372`
- `planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt` SHA256 `e61778fa89a4abfda2471c61db009f78671414bf53e46c1197b36c4546a5dc31`
- `planning/roadmap/ADDENDUM-PRO-WORKFLOW-2026-11-06.txt` SHA256 `a35c7df10be3ead291b19e731e2b912a9909e882c926e4294a3c3a4e6cf8f13b`
- `planning/roadmap/ADDENDUM-QUALITY-BENCHMARKS-2026-11-06.txt` SHA256 `f59d87a12a8222da7f7fa87f571ee82f045c3b6b7fa9f1d7107da22d17dac3cb`
- `planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt` SHA256 `70196706ec8572da8595cb8dd9966fe623b4eaedaa4a44e051f16b722c9602f5`
- `planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt` SHA256 `c16970a50d2e9138895dec4b653cfcc0bdc4f5bb47bfa168ecea0b3a7b52837a`
- `planning/roadmap/ADDENDUM-SUITE-PRINCIPLES-2026-11-06.txt` SHA256 `18a944472c7e5193841ef9f844df468e03cb09469253051a371f5493d2c14f35`
- `planning/roadmap/ADDENDUM-SUITE-WIDE-2026-11-06.txt` SHA256 `e7be53b5d1096bacff6084fc7e48a31449b85a83293f59b8ea7280f9f9ae1c2d`
- `planning/roadmap/ADDENDUM-UX-SYSTEM-2026-11-06.txt` SHA256 `074ded6720b81e972273ee8dfc452197fb40cc9ffaa57011ed9cbb308ed3a723`
- `planning/roadmap/ADDENDUM-WORKSPACES-2026-11-04.txt` SHA256 `e2c4f98b3dd390fb85fcad847ad43fdeb28ec4f1fbc40fa69bf6534659cdbe80`
- `planning/roadmap/DECISIONS-2026-11-04.txt` SHA256 `565aed8a09abda9542c5fb68ee8c08951b699e5d8d3fe365e17fbd5a82a18bf4`
- `planning/roadmap/DIRECTIVE-2026-11-04.txt` SHA256 `8a8bd728f6875a5864c6a60a081174e0b3beba8ac24b64d2f7dc937362324fa8`
- `planning/roadmap/OWNER-BREADTH-FIRST-2026-11-06.txt` SHA256 `c7a5da41371b0a4c3663ff40e4b2f659f180e6034054e21de86d675d2aab5ed6`
- `planning/roadmap/OWNER-RELEASE-CADENCE-2026-11-05.txt` SHA256 `53380799c5b8cb0b64213eece3f72fc979330d71919d38541194b0650b0123cd`
- `planning/roadmap/OWNER-REORDER-2026-11-06.txt` SHA256 `4886628202357f270a9958e1b375c6c0982348c9144dbe7dd0a6a9f3acb5fd64`
- `planning/roadmap/ARCHITECTURE-READINESS.md` SHA256 `c28d1d833a9e691f0f5a9b3db6d99683ab050c74595dc9c391e3c23e22f47b0f`
- `planning/roadmap/ARCHITECTURE-TARGET-2026-11-06.md` SHA256 `c8304bea5744e0d1f436c00223da14eaddfc87fba2c990a1f395f557273f5fb7`
- `planning/roadmap/ARCHITECTURE-PROGRAMME.md` SHA256 `7de021ff769578da8ee23988586bb11fdb87d4e5bbae8cbf43881f906cc869a5`
- `planning/roadmap/RELEASE-MAP.md` SHA256 `740a6ac31ec5cd17906a12ff6ef788e9435ee5d82480283987cd32adf5df97b1`
