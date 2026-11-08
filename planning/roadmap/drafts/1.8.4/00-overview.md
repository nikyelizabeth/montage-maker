# Linked variations 1.8.4 - DRAFT

Agent: codex
Status: draft; planning task complete, no implementation or queue activation authorized here.
Baseline: db47e5f, branch lane-b, 2026-11-07. Existing dirty tracked planning/CODEX-TASK.md belongs to another task and is untouched.

## Authority and activation decisions
Assigned PLAN-draft-1.8.4 owns this draft directory only, plus explicitly required task/report/log bookkeeping. No tracked files edited or committed. The stale 'Moved from lane B' instruction to commit on develop conflicts with explicit current Lane B instructions: stay on lane-b. Original PLAN's 3699z/1.6.13/REPORT instructions are historical; current override names Linked variations 1.8.4 and live ranges 4962-4990 with 4993/4995/4996/4997 gates. Draft numbering starts 496001 as assigned. Activation must map these drafts into available live prefixes; never place 496001 files directly into the live queue without reconciliation.
Licensing-split decision shifts later unpublished versions by two when PLAN-1.6.12 activates. Current RELEASE-MAP still names Linked variations 1.8.4. Preserve that milestone, resolve actual version/ranges against the map at activation, update all future release references consistently in authorized Lane A planning. Do not renumber published releases. No authoritative map/queue mutation in this draft.

## Baseline audit (source evidence, not runtime proof)
- Targeted rg over src/shared, src/main/projects.ts, renderer store and docs/CHECKLIST.md found no linked-variation engine; CHECKLIST overlay 'inheritance' is not PF2-7. Search absence is bounded, not proof about every file or future branch.
- src/shared/documents/model.ts already defines DocumentSet, DocumentRecord, AssetLink live/pinned/frozen/override, DerivedInfo, addLink, wouldCreateCycle, linkStatus, undoOwner, staleDependants, cacheKey, packageManifest and relinkByHash. Its opening contract explicitly says these pure types/validators are not wired to projects on disk, preview or export. Reuse and audit, do not call it finished integration.
- src/shared/montage/model.ts contains scene/panel/clip/effect data; src/main/projects.ts uses sealed sessions and queued audio persistence. Existing main-owned project save/authorization is authoritative.
- Existing test/documentLinks.test.ts, projectFile.test.ts, montage.test.ts, montagePlan.test.ts, outputLimits.test.ts and projectLifetime.test.ts are regression anchors, not passes claimed by this planning run. Named new test files in tasks are planned deliverables.
- Read shared/main/renderer READMEs; pure shared core must not import I/O/React/Electron; UI never bypasses central services. Initial audit attempted nonexistent src/shared/montage/commands.ts: rg emitted 'The system cannot find the file specified.' The drafts intentionally require symbol-level activation audit instead of assuming that file exists.

## Execution order and PF2-7 coverage
| Draft | Coverage / concrete slice |
|---|---|
| 496001 PQ8-refresh | First dependency refresh; supported majors, licence/advisory evidence, full checks |
| 496002 PF27-audit | D02 variation transactions and E01 evidence refresh; exact acceptance and architecture-gate matrix |
| 496003 PF27-model | Shared sources/master identity, selected inherited edits, per-item/property overrides; PF2-4 extension compatibility |
| 496004 PF27-commands | Create/edit/reset/detach/remove reversible operations, source preservation and undo ownership |
| 496005 PF27-persistence | Main-owned versioned save/autosave, atomic backups, protected isolation, newer-format refusal |
| 496006 PF27-propagation | Master propagation, idempotency, revision snapshots, preserve local overrides and competing edits |
| 496007 PF27-manager | Real navigator/create/edit workflow using existing UI, manual aspect/crop and selection |
| 496008 PF27-conflicts | Base/master/local conflict view and reversible choices including deletion/timing conflicts |
| 496009 PF27-export | Variation-specific presets, immutable revision exports and actual preview/export parity |
| 496010 PF27-recipes | YouTube 16:9, TikTok/Reels 9:16 highlights, lyric video, 1:1 teaser, clean version; actual outputs/recipes |
| 496011 PF27-help-demo | PQ-3/4/7, J1 stage 7 tutorial and applicable J2 stages, offline help/current real screenshots/demo |
| 496012 PF27-health | Required MT-7/8 five indicators, whole-suite QB summary, debt/flag/flaky trends, DR and human build |
| 496013 REVIEW | Independent sonnet release review, source ledger and security/integrity first |
| 496014 QA | Full checks/audits/budgets/journeys/restore/kill/UX/three-platform gate |
| 496015 prep | Version and artifact reconciliation after QA, rollback/update evidence |
| 496016 release | Kind: release; runner-only publishing after all gates |

Full original PF2-7 text and all requested original source requirements are preserved in source-acceptance.txt with SHA-256 source-manifest.json. Apply milestone-specific lines plus all cross-cutting safety/quality requirements. This is preservation evidence, not proof of implementation. No old feature IDs are copied from queue-hold because this PLAN's reconciliation inventory assigns only the NEW PF2-7 row. All five examples and inheritance/conflict/export requirements are scheduled above.

## Readiness check / gate routing
D02: contract and stable IDs/revisions/transaction boundaries in audit/model. E01: reuse previous SQLCipher/operation replay/variation feasibility; refresh only missing fixture evidence in audit. I01: propagation/conflict vertical slices, conditional on exact G-DATA and G-MIGRATE scope if adopting new storage or converting real data. Those decisions are never inferred from a roadmap approval. Missing approval leaves existing store active; compatible work proceeds. Do not create new SQLCipher/data engine experiment or automatic gate approval.
I04: reuse approved shared colour path/metadata without replacing it; dependency on E03/E06 remains for any affected colour/text integration. Lyric content reuses TextSpec under G-TEXT rules. T03: all feature regression matrices plus QA real cross-studio journeys, fixed-seed crash/restore and update/format rollback.
S1: per-profile keyed storage with no equality oracle or plaintext cache. S2: retain actual nondeterministic outputs plus recipe. S3: realistic protected/hidden/decoy/large/incomplete-recording restore fixtures. Unknown/newer fields and working recovery fallbacks preserved. Source identifiers/timecode/projection/stereo metadata remain compatible with extreme-resolution/language/conform work; no promise of 32K or localized production now.
Extension point: a variation uses stable source/item identity + inherited revision + explicit override scope; language and smart-reframe/short-form adapters can attach later. No required constraint change outside draft ownership; report carries this proposed extension point for activation into ARCHITECTURE-READINESS if needed.

## Size, dependencies and boundaries
12 pre-review implementation/support tasks (8 feature slices model through recipes), 4 gates, each checkpoint at most 1-3 hours and activation must split further if measured scope exceeds that bound. Within the assigned ~15 implementation-task threshold; no new release proposed now. Existing architecture estimates I01 12-20 tasks mean these drafts are a minimum compatible scope, not a delivery promise. If activation finds a data-engine adoption prerequisite unfinished or implementation exceeds the threshold, propose a two-slice split: A 'create and export linked variants' (model/commands/persistence/manual manager/presets) and B 'master update and conflict workflow' (propagation/conflicts/recipe polish); each gets hygiene/help/health/review/QA/prep/release with all criteria retained. Never ship 'linked master propagation' before it works; do not silently remove it. Activation planner alone updates map/numbering within authorization.
Linear dependencies keep partially implemented UI hidden; manual recipe workflows do not require future automatic smart reframe, short-form generation, PF2-4 localization, direct publishing or cloud services. No future feature is falsely scheduled here.

## Cross-cutting source routing
- Production PF2-7 -> 003-010; PF2-4/5 compatibility -> 002/003/010 only, no future feature implementation.
- Workspaces, SP-2/3, hardware adaptive -> every task binding block, 004/007/009/010, QA; no full project copies, no video-only audio startup, CPU/manual fallback, protected isolation.
- PQ-8/MT-6 -> 001; PQ-2/RH-1 -> 005/006/QA; PQ-3/4/7/HD -> each visible task + 011/QA; PQ-5 all platforms -> every task/QA/prep; PQ-9/QB/UX-9 -> 012/QA. No invented budgets/benchmark scores.
- MT-1/2/3/4/7/8/9/10/DR/HI -> 012 and QA; D-001/003/007 reviewed only if relevant to actually touched code; D-005 protected-path constraint stays a safety requirement, never a cosmetic cleanup. No unrelated debt refactor for quota.
- UX/SP consistency/accessibility -> 007/008/011/012/QA, real keyboard/list and screen-reader evidence where feasible, DPI and detached windows; variants written and justified.
- RH-2 -> retain existing plugin/extension isolation, no new host work; RH-3 -> no cloud/web feature here; existing cloud modes never bypassed by a later adapter. RH-4 -> source preservation table/manifest and review.
- Decisions/directive/owner reorder -> preservation, stable/dev separation, small bounded tasks and authoritative current milestone ordering; historical approval-before-publish superseded by automated runner gates. Reversed cadence document is preserved as history, not applied.

## Licence-sensitive items
No new dependency is required by PF2-7 itself. PQ8 and any proposed SQLCipher, text, reframe model, codec or media/demo dependency must verify precise distribution terms and notices against proprietary distribution policy. No GPL/AGPL product link/bundle without review + owner agreement; LGPL only dynamic/replaceable with obligations. Keep forbidden backend/interface, write DEFERRED-FEATURES reason/unblock/owner decision if needed at activation; no purchase or legal conclusion. No actual new deferral asserted by this planning run. No export default or FFmpeg build change is planned.

## Planning validation
Tests: none (planning only); no product pass, runtime feature, platform or release claim. Validate 16 full-header drafts, unique IDs, dependency closure/order, numbered done-when checkpoints, shared binding rules, source manifest hashes and no tracked diff introduced. Report/log/task STATE are the only explicit bookkeeping exceptions outside draft ownership. Planning output is ignored and the task forbids tracked edits; do not force-add it or make an empty commit.

