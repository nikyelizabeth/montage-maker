# 1.8.15 Stabilization 2 - DRAFT

Agent: Codex
Journey status: planning only. J1-J7 passing/possible/total is not measured here; implementation/gates must report it first. No new journey or feature claimed complete.

## Scope, authority and activation
No new features. Current PLAN override and RELEASE-MAP milestone win over historical 1.6.20/4310-4399 and the stale "1.8.0-1.8.8" shorthand. Harden the actual completed milestones since previous stabilization through Extreme resolution, including Advanced timeline/multicam, pro ingest/conform, captions/takes, linked versions, Audio/Auto Montage, Live pro, Music expansion, immersive, post-production, Advanced AI, Localization, Image design and Export/publishing. Keep explicit future scope (Documents depth onward, Connect/extension future features, encrypted co-editing, speculative engines) outside this release.

Lane B output only. Draft numbers start 540001; Lane A refresh maps implementation tasks to live 5402-5430, REVIEW 5433, QA 5435, prep 5436, runner release 5437. Never promote these drafts automatically. Pending licensing-split +2 renumbering is not applied here: resolve actual milestone/version/free tag at activation before changing task headers, release gates and maps together. Historical moved-to-develop footer does not override current Lane B assignment. No tracked files, queue files or release map edited by this task. Required ignored STATE/report/log are bookkeeping exceptions to draft-only ownership.

14 pre-gate tasks (including separate help/onboarding, i18n, demo and health), 4 gates. No split proposed now: 11 excluding help/i18n/demo support is within the ~15 ceiling, and no real defect volume exists yet. Each category fixes one reproduced issue/missing test in 1-3h checkpoints, not a whole milestone; activation ledger may fan out bounded fixes. If evidence exceeds ~15 implementation tasks, propose safety/recovery and workflow/performance slices using PLAN 5437za...zz routing; Lane A must update map consistently with owner policy, repeat PQ-8/support/full gates for every slice, preserve all unresolved acceptance. No new release is authorized by this draft.

## Evidence and honest limits
Current branch lane-b; git log develop..lane-b returned no commits. Entry dirty tracked file planning/CODEX-TASK.md is unrelated and untouched. Upstream 1.8.0-1.8.14 reports available now are PLAN-draft reports, not completed product QA. Selected reports (Live, Immersive, Export, Extreme resolution) explicitly describe future implementation and missing measurements. Therefore no future regression, performance number, debt eligibility, supported platform or gate approval is invented. Evidence-triage collects all actual release QA/reports/CODEX-LOG/crash diagnostics/feedback/issues, hardware/QB/journeys, TODO/FIXME and docs gaps when activated; private sources absent then are labelled missing. No accounts/installations/purchases or network issue access needed for this planning-only deliverable.

## Requirement routing
Full exact source text is retained in source-acceptance.txt with original-byte SHA-256/line counts in sources.json. Applicable source lines are acceptance, not optional context; task-local concrete acceptance plus binding shared section applies to every checkpoint. At activation, evidence task creates line-level applicability/disposition links for current source versions; historical/future lines remain preserved, never converted into feature approval.

| Source family | Primary tasks/gates |
|---|---|
| PLAN no-features, bug order, source reports, <3 items | 001 first, 002 ledger, 003-010 conditional fixes, 033/035 |
| PQ-8, MT-6 support/major upgrade | 001 and 035; separate bounded majors only with actual support evidence |
| RH-1, DR, S1/S2/S3, PQ-2, T03 | 003, 005/007, 014, 033/035; randomized stabilization crash lab |
| Timeline/captions/variations/conform | 004 plus 003/007/035 |
| Audio/Live/plugin/immersive/post-production RH-2 | 005 plus 003/035; sonnet safety/native/RT |
| AI/Image/colour I04 E03/E06, TextSpec, architecture gates | 006, 014/033/035; no new adoption |
| Publishing/cloud RH-3/CL-5/licensing policy | 001/006/007/013/033/035/036; shared deferral rule |
| Hardware-adaptive, SP-1/UX-9, PQ-9/QB | 008, 014/035; whole-suite references remain internal |
| MT-1..5, debt/flags/flaky, health ratchet | 009, 014/033/035; no speculative quota cleanup |
| SP-2/SP-3, UX-1..12, workspaces, accessibility | 010 plus all UI tasks/014/035 |
| PQ-3 extraction/pseudo-locale/RTL | 011/035 |
| PQ-4/HD-1..5, WJ tutorials, screenshots | 012 plus every visible fix/035 |
| PQ-7 demo/What's new | 013/035/036 |
| WJ J1-J7, MT-7..10/HI/ME, human-build, incident/support docs | 014/035 and preceding affected fixes |
| PQ-5 platform artifacts, downgrade/update, no hand release | 035/036/037 |
| DECISIONS/DIRECTIVE/reorder/cadence preservation | 002/033; current breadth-first map and explicit gates win, no removed feature |

## Readiness check
Reuse specialized engines and existing security/project/media/job/operation/clock interfaces. No engine/store/renderer/security policy replacement in stabilization. I04 verifies shared studio colour integration with E03/E06 evidence, tolerances and CPU fallback; no unapproved replacement. T03 cross-studio reopen/journeys, update/format rollback and soaks are explicit. G-DATA/G-MIGRATE/G-MEDIA/G-GPU plus capture/text/document gates require scoped recorded approval before mutation; estimates/flags do not approve migration. Extreme resolution remains offline/proxy with checked arithmetic/RAM/VRAM/disk preflight and existing go/no-go, not real-time 32K. Extension points and new constraints must be recorded with evidence in readiness register by Lane A if found; no out-of-ownership register changed here.

## Licensing and deferrals
Audit code, SDK/model weights/data/fonts/media and codecs separately under proprietary distribution policy. High-risk paths include ARA2/Link, Dolby/HRTF/ADM, AI weights, FFmpeg, fonts and publishing/vendor SDKs. No library or legal conclusion selected here. Incompatible feature stays DEFERRED with interface plus register reason/unblock/owner decision, never silently removed. Existing defaults unchanged pending owner decision. No purchase/account/service installation or blanket licensing approval.

## Draft inventory
- [540001-PQ8-refresh.md](540001-PQ8-refresh.md) - sonnet; depends external: preceding Extreme resolution release QA done
- [540002-evidence-triage.md](540002-evidence-triage.md) - haiku; depends STAB2-PQ8-refresh
- [540003-restore-isolation.md](540003-restore-isolation.md) - sonnet; depends STAB2-evidence-triage
- [540004-timeline-text-variants.md](540004-timeline-text-variants.md) - haiku; depends STAB2-restore-isolation
- [540005-audio-live-safety.md](540005-audio-live-safety.md) - sonnet; depends STAB2-restore-isolation
- [540006-visual-colour-parity.md](540006-visual-colour-parity.md) - sonnet; depends STAB2-restore-isolation
- [540007-delivery-job-resilience.md](540007-delivery-job-resilience.md) - sonnet; depends STAB2-timeline-text-variants, STAB2-audio-live-safety, STAB2-visual-colour-parity
- [540008-scale-budgets.md](540008-scale-budgets.md) - haiku; depends STAB2-delivery-job-resilience
- [540009-test-debt-flags.md](540009-test-debt-flags.md) - haiku; depends STAB2-evidence-triage
- [540010-consistency-accessibility.md](540010-consistency-accessibility.md) - haiku; depends STAB2-delivery-job-resilience
- [540011-PQ3-i18n.md](540011-PQ3-i18n.md) - haiku; depends STAB2-test-debt-flags, STAB2-consistency-accessibility
- [540012-PQ4-help-onboarding.md](540012-PQ4-help-onboarding.md) - haiku; depends STAB2-PQ3-i18n
- [540013-PQ7-demo.md](540013-PQ7-demo.md) - haiku; depends STAB2-PQ4-help-onboarding
- [540014-health-review.md](540014-health-review.md) - sonnet; depends STAB2-scale-budgets, STAB2-test-debt-flags, STAB2-PQ7-demo
- [540033-REVIEW-1.8.15.md](540033-REVIEW-1.8.15.md) - sonnet; depends STAB2-health-review
- [540035-QA-1.8.15.md](540035-QA-1.8.15.md) - sonnet; depends STAB2-REVIEW-1.8.15
- [540036-prep-1.8.15.md](540036-prep-1.8.15.md) - sonnet; depends STAB2-QA-1.8.15
- [540037-R-release-1.8.15.md](540037-R-release-1.8.15.md) - sonnet; depends STAB2-prep-1.8.15
