# Task (DRAFT - activation audit required)

Status: draft
Id: PF27-help-demo
Release: 1.8.4
Lane: A
Model: haiku
Size: small
Owns: docs/help/, docs/journeys/J1.md, docs/journeys/J2.md, docs/demo/, src/renderer/src/i18n/, planning/app/checks/linked-variation-journey.mjs
Must-not-touch: Stable checkout/data, runner/lock/release scripts, queues outside activated task, unrelated modules
Tests: npm run typecheck; npm run journeys; hardware-locked journey harness; existing help/i18n coverage checks
Depends: PF27-recipes
Agent: assigned by runner
Output: validated checkpoint SHA(s), actual test output and planning/reports/PF27-help-demo.md

## Goal
Finish PQ-3/PQ-4/PQ-7: extract touched user text into existing i18n, logical CSS/pseudo-locale validation; local help F1/context/search links, COVERAGE and release onboarding/what-is-new; a licence-clean demo opened as a copy. Ship truthful J1 stage 7 vertical-promo tutorial and applicable J2 highlights/vertical stage tutorial with real fixtures and harness screenshots.

## Numbered checkpoints (1-3 hours each; split if audit exceeds this bound)
1. Read relevant contracts and audit current symbols/tests plus completed prerequisites. Done when exact touched files, missing behavior, applicable source-acceptance lines, fixture expected results and gate status are recorded; do not redo verified earlier work.
2. Complete only the missing bounded slice described above. Done when: J1 stage 7 creates vertical promo with an intentional override, propagates master edits, resolves conflict, exports, archives and reopens with hashes. Demo has recorded asset licences; help explains limits, shortcuts/troubleshooting and manual paths. No previously passing stage regresses; pseudo-locale does not clip.
3. Validate and document this checkpoint. Done when listed checks have real quoted results, appropriate regression fixtures and app evidence are inspected, current help/tutorial and contracts are updated, docs map is fresh when applicable, STATE is updated and validated work is committed. If scope exceeds 3 hours, split remaining work before review/QA with dependency and acceptance preserved; never label untested behavior done.

## Binding acceptance (all checkpoints)
Read 00-overview.md and every applicable line of source-acceptance.txt; the current Linked variations milestone overrides stale numeric instructions. Read docs/MAP.md and touched module READMEs/security/project-state/media-access contracts first; narrow directory Owns to exact files in STATE before implementation, no unrelated edits. All dependencies mean validated completed work, never presumed future implementation.
PF2-7 serves J1 stage 7 and applicable J2 vertical/highlight stages. Reuse existing operations/undo, project graph, timebase, shared UI tokens, Inspector, jobs, encryption and render presets; no parallel project engine. Per-item overrides and original sources survive every operation. All three platforms are acceptance; label untested evidence honestly.
Protected sources/derivatives/recipes/indices/temps/backups never touch plaintext disk or shared caches; authorization is main-owned, no cross-profile equality oracle or hidden/decoy enumeration. Private Browsing writes no identifying persistence; video-only never starts audio service; RT thread never waits on IPC/disk/locks/renderer. Never interrupt recording/exports on view switches.
D02/E01 evidence is refreshed, not rebuilt. I01 production data adoption requires recorded G-DATA and G-MIGRATE for old data as applicable; absent approval keeps existing authority and blocks only dependent adoption. I04 reuses the approved colour/text path (E03/E06 dependencies); no new colour/text/renderer engine. T03 journeys/recovery applies. New process/engine/security policy or adoption needs its actual owner gate; flags do not grant approval.
SP-3 actual outputs and recipes (source IDs/hashes, op/model versions, parameters, seed, licence) remain durable, especially nondeterministic outputs. Cache ownership is per profile. No source modifications or cleanup of its only copy.
New UI/help follows ux-guidelines/shared components and consistent selection/gestures/shortcuts/undo names; studio variants need written reason. Quick/Standard/Pro never alter content or hide modified settings. Each visible slice ships current help, offline context link, COVERAGE and inspected real hardware-locked app screenshots; newly possible journey stages get tutorials. Use i18n/plurals/logical CSS and accessible keyboard/list alternatives.
Licences/consent checked; no purchases, signing, accounts, installs or legal claims. No GPL/AGPL product bundle/link without licensing review and owner agreement; LGPL only dynamically linked/replaceable with obligations. Record dependencies/notices; blocked feature is DEFERRED with interface intact and DEFERRED-FEATURES entry (reason/unblock/owner decision), never removed. Codec/FFmpeg changes update CODEC-LICENSING and notices; do not change export defaults.
Never weaken/quarantine encryption, integrity, recovery, protected-media, recording-safety or parity tests. Hardware checks use planning/hw.ps1; isolated TEMP MONTAGE_USER_DATA/MM_DATA only, no Stable data. Regenerate/check docs map after source/contracts changes. Quote actual checks/failures/screenshots/platform gaps; update HANDOFF/CHECKLIST when stage completes.
Commit rule: after relevant checks pass, commit each bounded validated checkpoint on develop with "<release> <area>: <Id> ... (<Agent>)"; update STATE before each commit and stopping. Full npm test + npm run build once before final task/stage commit; native suite if affected. Agent/report/log include actual SHA and result; runner alone releases. Do not execute this DRAFT or promote queues.

