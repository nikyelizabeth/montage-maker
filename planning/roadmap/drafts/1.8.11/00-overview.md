# 1.8.11 Localization - DRAFT
Agent: Codex
Status: draft; not queued, implemented or approved for engine adoption
Source: planning/queue/5240-PLAN-1.8.11.md, current milestone PF2-4; UX-11 is explicitly assigned here.
Activation must refresh code/test evidence, prerequisite SHAs, exact Owns and all platform availability.

## Journey outcome and acceptance
Enable one production to retain original content while a creator makes language variations of titles, graphics, captions, voice-over/dubbing and audio mixes, sees precisely which language items need updating, and exports the selected language with its own preset. Extends J4 stages 5/6/7, J2 stage 3, J3 delivery and J7 caption editing; no claim that later publishing, archive or automated media QC stages are now complete. UI direction is independent from production language.
This is planning evidence, not runtime success. No tests, hardware runs or screenshots of product behavior were performed for this draft.

## Authority, numbering and scope
Codex decision: the current Lane B task overrides the copied "Moved ... develop" footer and stale 3699z/1.6.13 template. Stay on lane-b; draft filenames are 524001..524019 as explicitly requested, never live queue prefixes. At activation Lane A planner maps them into 5242..5270 with REVIEW 5273, QA 5275, prep 5276, release 5277, or a confirmed split mapping. Do not activate these filenames directly.
The licensing decision records a future +2 version shift after the 1.6.12 split. This draft retains the explicitly assigned 1.8.11 Localization label. Activation must reconcile the then-current RELEASE-MAP by milestone, not guess a new version or mutate the map here.
15 implementation tasks plus four gates; 19 total. Each contains full headers, three numbered concrete checkpoints and the validated-commit rule. Lane A is the intended implementation lane: model/consent/migration/render/audio work is not suitable for Lane B. Smaller docs-only slices may be reassigned with exact non-overlapping Owns.

## Proposed split for activation (no map/queue edits here)
Although this is at the task's approximate 15 implementation-task threshold, nine substantial feature/integration slices plus suite-wide RTL make one release risky. Prefer two user-visible releases:
A: dependency refresh, contract audit, language model/UI, titles/graphics, captions, change tracking adapted initially to text/captions, per-language export of those assets, help/demo and benchmarks, then all four gates.
B: consented voice assignment, language mixes, extending change tracking/export/help/demo/benchmarks to voice/mix, full shell and studio RTL, maintenance, then all four gates.
Preserve every acceptance line and add explicit A/B checkpoint ownership when splitting; repeated names here are incremental extensions, not duplicate implementations. Manager assigns actual versions/queue prefixes consistently with map and later unpublished plans; never renumber published versions. Alternative single release remains fully dependency ordered below. No new engine programme or actual release has been created.

## Task manifest / acceptance coverage
| Draft file | Coverage / newly missing slice |
|---|---|
| 524001-PQ8-refresh.md | PQ-8, MT-6 support/advisories/licences first |
| 524002-L-audit-contract.md | PF2-4 audit, extension contracts and dependency evidence |
| 524003-L-language-model.md | language versions as linked variations, persisted identity/override safety |
| 524004-L-version-ui.md | nondestructive language selection and management |
| 524005-L-titles-graphics.md | localized titles AND graphics text, layout/parity |
| 524006-L-captions.md | localized captions, original cues/source timing preserved |
| 524007-L-voice-adapter.md | dubbing/voice-over assignment, consent/licence/provenance |
| 524008-L-audio-mix.md | per-language audio mixes, DME/sync/loudness parity |
| 524009-L-change-tracking.md | affected-language update listing, revision-safe review/conflicts |
| 524010-L-export-presets.md | per-language export presets, actual selected-language output |
| 524011-L-rtl-shell.md | UX-11 shared shell mirroring |
| 524012-L-rtl-studios.md | UX-11 whole-suite mirroring/gesture/bidi/accessible alternatives |
| 524013-L-maintenance.md | MT-1/3 relevant debt/flag review, measured bounded cleanup or justified skip |
| 524014-L-help-demo.md | PQ-3/4/7, HD-1/2/3/4, translated-content demo/tutorials/current help |
| 524015-L-benchmark.md | QB, WJ, PQ-9 real metrics and journey evidence |
| 524016-REVIEW-1.8.11.md | independent sonnet review of all commits/haiku work |
| 524017-QA-1.8.11.md | RH-1/DR/T03, full suites/audit/budgets/health/journeys/UX/platform gate |
| 524018-prep-1.8.11.md | notes/help/licences/artifacts/upgrade/rollback/collision checks |
| 524019-R-release-1.8.11.md | runner-only publication, exact Version/Kind, result evidence |

## Current source audit (2026-11-07, local HEAD 0051c49)
Read docs/MAP.md and shared/main/renderer module contracts; no implementation module is changed by this task.
- src/shared/montage/model.ts ClipInstance has stable id/title/effect overrides; src/shared/montage/text.ts shares frame cues and placed text between preview/export. Reuse this machinery, not a second text/timing pipeline.
- Existing test/text.test.ts, textShared.test.ts, textFit.test.ts, textSchedule.test.ts, textTrack.test.ts and related fixtures are candidate preservation checks, not test results.
- src/shared/player.ts and test/playerTracks.test.ts handle language track preference; src/shared/split.ts and src/main/split.ts preserve stream language. These are partial media-language foundations, not a multilingual project manager.
- src/main/projectFile.ts sealProject/openEnvelope and test/projectFile.test.ts are existing protected-persistence boundaries. Never add a language-specific plaintext serializer.
- src/main/mixGraph.ts masterFilters/integratedLufs are existing mixing/loudness plumbing. Later language mixes must use completed mix/variation systems at activation.
- src/shared/assistant/cloud.ts has request/consent limits; this does not prove finished dubbing. Earlier Advanced AI and audio-post milestones must supply actual authorized adapters before task L-voice-adapter.
- Targeted rg searches across shared/main/renderer/test and CHECKLIST found no completed localization/variation/i18n manager. CHECKLIST's historical roadmap list is not proof of availability. No claim of exhaustive runtime absence or success.
- docs/spec/ux-guidelines.md explicitly records no full mirrored-suite evidence; it requires logical UI mirroring but retains left-to-right time, media pixels and channel identity.
- docs/benchmarks/real-world/README.md says missing evidence is unknown. Current files found include render baseline/parity and DAW results, not a measured multilingual reference result. Refresh latest relevant benchmark gaps before choosing implementation detail.
- docs/journeys/J4-filmmaker.md marks stages partial/not-run and later automated QC as future. Draft tutorials must not relabel the whole journey passing.

## Dependency/architecture readiness check
Theoretical: language variants reference stable entities/revisions and immutable export snapshots independent of resolution/backend. Planned: reuse Linked variations, shared text/colour, captions, Advanced AI dubbing and audio post. Tested in this session: planning structure only.
I01 is a compatible variation/conflict slice; actual new-data store adoption needs G-DATA, existing-data conversion separately G-MIGRATE with M01/M04 evidence. No approval means current store stays active; independent compatible work continues.
I04 is reuse of completed E03/E06 transforms, not a new colour engine. Text/colour parity must retain working/display/output space and font metadata. No G-GPU/G-MEDIA/G-TEXT adoption inferred from a feature task.
T03 is explicit in QA: cross-studio saves/reopens, rollback, real restore and crash drills. Future 32K, spatial video, shared GPU resources and web sync remain deferred; reference-only locale/revision/export snapshots avoid whole-frame duplication and permit those futures.
New extension point to carry into ARCHITECTURE-READINESS at activation: source-object revision plus per-language reviewed revision and retained actual output/recipe. No measured new engine constraint found. This task cannot edit the global readiness document.

## Source-line preservation and routing
source-acceptance.txt preserves 20 complete verbatim documents with SOURCE delimiters. All applicable lines are binding; current milestone overrides historical version assignments; future features stay future.
| Source | Where applicable requirements land |
|---|---|
| PRODUCTION-FEATURES PF2-4 | L-language-model through L-export-presets; PF2-7 reused predecessor, other PF2 items not duplicated |
| CREATOR-JOURNEYS | every feature states stage; L-help-demo/L-benchmark/QA run available stages with reopen/hash/workaround evidence |
| HARDWARE-ADAPTIVE | all tasks keep CPU/basic-tier path, lazy engines and RT priority; benchmark/QA record measured tiers |
| HELP-AND-CODECS | feature help/screenshots, L-help-demo coverage/tutorials/offline help, QA; CL-5 conditional, defaults unchanged |
| MAINTAINABILITY | PQ8, L-maintenance, bounded checkpoints, QA health/FLAKY/DR and prep incident/rollback readiness |
| PLATFORM-QUALITY | all tasks three-platform truthfulness, PQ-2 schema safety, PQ-3/4 help task, QA artifact/keyring enforcement |
| QUALITY-BENCHMARKS | contract evidence refresh and L-benchmark, QA regression ratchet; no purchase/install/public comparisons |
| RELEASE-HYGIENE | PQ8 first; QA audit/budgets; existing commercial obligations remain later, not invented here |
| REVIEW-HARDENING | QA restore/crash/downgrade; RH-2 retained for inherited plugin boundary, no new plugin host; RH-3 no implicit cloud authorization |
| SUITE-PRINCIPLES | original metadata/sources, shared commands/components, retained derived recipes/outputs and current cleanup ownership |
| UX-SYSTEM | L-rtl-shell/studios UX-11, all UI shared tokens/focus/gestures, QA consistency/accessibility/large fixtures |
| WORKSPACES | nondestructive switching/persistence/lifecycle and no lazy audio regression in all feature checks |
| DECISIONS / DIRECTIVE | originals/criteria preservation, consent/BYOK, no purchases, release gates and runner automation |
| OWNER-BREADTH-FIRST / CADENCE / REORDER | milestone names/current map win; reversed cadence historical; split proposal only, no queued changes |
| ARCHITECTURE-READINESS / PROGRAMME | I01/I04/T03 and separately recorded owner migration/adoption gates |
| licensing split decision | proprietary-safe dependencies, retained adapters and explicit deferral entries if licence-blocked |

## Licensing and deferred features
Licence-sensitive: AI dubbing models/weights/voices, optional cloud/provider terms, fonts, demo media and any third-party text/runtime addition. Existing consent does not grant voice/model redistribution rights. Do not ship GPL/AGPL product additions without review and owner agreement; LGPL only dynamic/replaceable with obligations. No actual new dependency/model selected here, so no new feature is declared licence-blocked on speculation.
If activation cannot meet terms, retain interface and safe imported/local voice alternative, add DEFERRED-FEATURES entry with reason/unblock/owner decision, report prominently, never call deferred dubbing implemented. No purchase/legal/security-policy approval is implied.

## Activation blockers vs current draft status
Draft complete does not mean predecessor features/gates complete. Verify linked variations/text/caption/dubbing/mix implementations, concrete test filenames, journeys command registration and platform artifacts. package.json currently has audit:release, bench:budgets, health:check, docs:map:check, drill:restore and drill:crash; it does NOT yet register journeys. Do not claim that command passes: use the real approved harness or repair registration in a bounded task before QA.
No code tests or build requested for this planning-only output; structural/source-preservation checks are recorded in the report. Planning files are gitignored and task forbids tracked-file changes: no artificial commit.