# Immersive audio 1.8.8 - DRAFT

Agent: Codex
Planning only. No implementation, queue activation, production adoption or licence approval.

Journey status first: J1 mix/master/export and J4 sound-mix/delivery gain immersive subflows only after implementation and actual harness evidence. Current journey documents mark relevant stages partial/not yet; drafting changes no runtime status.

## Authority, scope and numbering

The current PLAN override selects Immersive audio after Music expansion, before Audio post-production. This Lane B task explicitly asks for draft numbering from 512001, so implementation/support drafts use 512001-512018; gates use 512053/512055/512056/512057. These are draft-local filenames, not live queue assignments. At activation translate into PLAN live range 5122-5150 and REVIEW 5153 / QA 5155 / prep 5156 / release 5157, or approved split continuation 5157za... with 5157zw..zz gates. Every task has a unique Id header and explicit dependencies.

The licensing-split decision shifts later unpublished releases +2 when PLAN-1.6.12 activates. Keep this requested folder/version provisional: activation resolves by milestone, checks published tags/releases/drafts and refreshes all affected versions/dependencies consistently. No map/queue changes here. Ignore stale embedded PLAN numbers 3699z*, 1.6.13, and its obsolete planning/REPORT.md instruction. Current task requires planning/reports/PLAN-draft-1.8.8.md. The historical moved-to-lane-A paragraph conflicts with the explicit present Lane B assignment: stay on lane-b. Planning files remain ignored, no forced commit or edits to tracked files.

Bounded acceptance: 22 draft task files with complete headers, dependency-ordered numbered checkpoints and concrete done-when tests; complete dedicated immersive scope plus inherited safety/quality gates, traceable preserved source text, split proposal and explicit licensing constraints. Only this draft directory and required Lane B task/state/report/log are written.

## Audit evidence (2026-11-07; not runtime verification)

- `src/shared/music/channelLayout.ts` already defines all standard presets through 11.1.8, custom speaker layouts, discrete N, validators and sparse default routing. Model has no arbitrary speaker-count limit. Presets lack positions; source explicitly requires verifying 11.1 extra positions before spatial panning. Default routing is not a certified downmix. Reuse it.
- `src/shared/music/model.ts` says surround later changes routing matrices, not the format. `test/channelLayout.test.ts` exists; tests were not run in this planning task.
- Targeted `rg` over CHECKLIST, shared/music, native audio and audioService found layout/routing groundwork, no object-authoring, HRTF/binaural, ADM or calibration implementation. This is bounded search evidence, not proof about every file. Surround panner/monitoring and VST3 are earlier-release dependencies; refresh their eventual code/test evidence before adding anything. Audit/gap tasks explicitly prevent building a second system.
- `docs/benchmarks/real-world/README.md` records no reference-app run. DAW 1.6.6 soak reports two 610.4-second workloads and zero xruns/overruns on one Windows desktop, with no real four-input hardware evidence. That is not an immersive baseline or a reference score. Refresh latest measurements at activation.
- D-001/D-007 in DEBT apply to already-touched audio validators; D-005 protected-path constraint stays mandatory. Device-loss and encrypted recovery fallbacks must not be retired speculatively.

## Proposed split (18 implementation/support tasks exceeds ~15)

Propose three usable slices, without assigning new version numbers or changing the authoritative map here:

| Slice | Tasks | Useful end state |
|---|---|---|
| A Objects and speakers | 512001-512006 | Author and automate beds/objects through verified speaker monitoring |
| B Headphones | 512007-512009 | Licence-cleared generic HRTF monitoring with master unchanged |
| C Interchange and calibration | 512010-512015 | Open ADM exchange, manual calibration, room measurement where feasible |
| Shared support | 512016-512018 | Apportion debt/flags, help/i18n/demo and benchmark/journey work into EACH slice |

Each activated slice starts PQ8 and ends its own REVIEW/QA/prep/runner release. Clone/narrow the gate templates without dropping applicable checks. User-visible tasks already own help/tutorial/screenshots so those never wait for slice C consolidation. Every slice keeps functional controls only; blocked licensed paths retain interfaces and explicit deferrals. Lane A activation planner updates RELEASE-MAP and later unpublished plans consistently; no split is silently activated here. Foundation gaps exceeding one checkpoint get additional bounded tasks before object dependencies and review. No acceptance is removed.

## Requirement coverage and applicability

`source-acceptance.txt` preserves the full original text of 22 sources, with exact-byte SHA-256 identifiers and line counts in `source-ledger.json`. Applicable lines are acceptance, not optional background. Every task embeds cross-cutting safety and execution acceptance. Historical numeric instructions yield to current milestone/explicit override. No original queue-hold feature ID is relocated by this new IMM-OBJ scope; activation rechecks reconciliation evidence before queue promotion.

| Source requirements | Coverage / disposition |
|---|---|
| IMM-OBJ; immersive addendum; RH-4 | Foundation audit/gaps, object model/DSP/UI, HRTF review/DSP/UI, ADM contract/import/export, calibration model/UI/measurement; Dolby retained as licence-gated deferral below |
| Five distinct audio concepts, named standard/custom/discrete layouts, sparse matrix, layout-sized buses | Audit/gaps, object model/DSP and common acceptance; no arbitrary model ceiling or certified-layout inference |
| WAVE masks/height metadata; RF64/W64 >4GB; FLAC/AAC/Opus ceilings; WASAPI/exclusive/ASIO/CoreAudio/JUCE/VST3 arrangements | Audit limits register and ADM contract/export, QA real device/plugin/platform limits; no silently dropped channels |
| WJ-1..5 | J1 stages 3/8 and J4 stages 5/7 subflows named in tasks, tutorials/demo, bench/journeys and QA all previously possible stages; real save/close/reopen hashes/time/crashes/workarounds/UX/budgets |
| Hardware adaptive | CPU path and measured low/mid/high resource limits, stereo lazy/no spatial loading, video-only no audio service, RT priority over background jobs; no required GPU |
| HD-1..5 | Per-feature real help/screenshots/tutorial, consolidation and offline contextual help, style/coverage/link checks |
| CL-1..5 | Codec register/notices on changes, official licence review, no export-default/FFmpeg switch for licensing without owner; commercial legal gate remains later |
| MT-1..10, DR/IR/ME/HI | PQ8 support/advisories, D-001/D-007 bounded debt, flag lifecycle, health/flaky ratchets and evidence, support/incident/restore/rollback docs kept current; no speculative frameworks |
| PQ-1/2 | Redacted local diagnostics/no telemetry; format/writer versions, unknown field retention, atomic backups and newer refusal, rotation/encryption/restore and Private Browsing no identifying backup |
| PQ-3/4/5 | Touched strings, plurals/locale formats/logical CSS/pseudo-locale, help/onboarding/demo and all-platform builds/native/tests/launch/artifacts, insecure keyring fails closed |
| QB-1..6 | Versioned hashed licence-clean fixtures and actual same-settings metrics, internal references only; no reference install/account/purchase, missing comparison explicitly partial/unknown; same-studio regression blocks QA |
| PQ-8/9 | Refresh first; audit:release/advisories and budgets gate, default tolerance from measured budget; never invented baselines or auto-major in QA |
| RH-1 | QA actual rolling AND premigration restore, migration rerun, all used workspace hash checks, 30-day premigration retention, downgrade/read-only refusal, fixed-seed crash/power-loss drills and update rollback |
| RH-2 | Existing plugin containment/broker/trust/no inherited handles/no keys/network-off contracts retained while bus negotiation tested; no new host/containment architecture |
| RH-3 | No cloud/web work or upload fallback; local protected processing. Existing precise E2E storage/Authorized cloud processing/Standard cloud model preserved for future work |
| SP-1..3 | BWF/iXML/source metadata/hashes retained, common concepts/undo and actual outputs AND recipes, safe source-preserving storage; unrelated AI/dedup remains its milestone |
| UX-1..12 | Shared components/tokens/gestures, variants written reason, Quick/Standard/Pro preserve modified data, command search/activity centre, scale, keyboard/list/screen-reader/contrast/reduced motion, logical CSS; full RTL remains Localization |
| Workspaces 1..13 | Immediate nondestructive switch with coherent saves, separate layouts, synchronized timelines, no interrupted recording/export; optional content never constrained by project-type tag |
| DECISIONS/DIRECTIVE | Feature preservation, security/data isolation, current implementations reused, bounded tests and real export/reopen; obsolete release approval replaced by current automatic runner rule; unrelated future studios/cloud/commercial work stays scheduled |
| Owner breadth-first/reorder/cadence | Current RELEASE-MAP milestone order wins; published releases never renumber; reversed cadence file historical; smaller user-visible split proposal only |
| Architecture I04 | No new colour engine needed for audio; panner visualization reuses shared colour/tokens. If actual transform work needed reuse I04/E03/E06 and applicable gate, never a studio-local colour pipeline |
| Architecture T03/S1/S2/S3 | Journey/update/format rollback/soaks at bench/QA; per-profile keyed content, actual output retention, realistic protected/hidden/decoy/large/incomplete-recording kill/restore fixtures |
| Architecture readiness | Stable ids, serializable pure shared model/timebase and platform adapters, existing audio engine/graph; no G-DATA/G-MIGRATE/G-MEDIA/G-GPU/new process adoption inferred; 32K stays Extreme resolution |

## Licensing and deferral

Dolby certified renderer/consumer delivery/branding remain DEFERRED pending official licensing review, owner-approved agreement and verification. This draft approves no SDK/name/logo use. Activation audit creates/refreshes DEFERRED-FEATURES feature/reason/unblock/owner decision entry and reports it; open ADM/core remain independent.

HRTF code and dataset rights are separate. ADM library, JUCE terms and container implementation rights require execution-time official evidence/version/hash/notices. No candidate licence is approved by this draft. No GPL/AGPL product bundle without review AND owner agreement; LGPL only dynamically linked/replaceable with all terms. Record every changed third-party licence in DEPENDENCIES. Unshippable components retain architecture/adapter slot, hidden unavailable controls and explicit deferral, never silent deletion. No purchases or legal conclusions.

## Readiness check

This is an extension of existing model/audio graph/monitor/jobs, not an engine replacement. Verify speaker positions and actual device/plugin limits; keep object coordinates/ids/sample-clock automation portable and independent of any renderer/vendor. HRTF/ADM adapters isolate licence choices. Bounded resource admission and stereo lazy loading prevent ordinary projects paying spatial costs. No larger readiness file edited outside ownership; activation audit carries new measured constraints there if needed.

## Files and validation

22 task files: 18 implementation/support drafts plus REVIEW, QA, prep and runner release. Numeric filenames list execution order; Id dependencies allow independent audit/calibration work after foundations. `draft_tools.py` generates the tasks/source snapshots only with `--generate`; default mode checks all headers/checkpoints/commit rules, unique ids, dependency existence/acyclicity and current source hashes/verbatim preservation. Run `python planning/roadmap/drafts/1.8.8/draft_tools.py` for structural validation. This is a planning check, not product test evidence.
