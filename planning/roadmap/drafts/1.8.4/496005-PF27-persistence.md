# Task (DRAFT - activation audit required)

Status: draft
Id: PF27-persistence
Release: 1.8.4
Lane: A
Model: sonnet
Size: small
Owns: src/main/projects.ts, src/main/projectFile.ts, src/shared/montage/, test/projectFile.test.ts, test/linkedVariationRecovery.test.ts, docs/DOWNGRADE.md
Must-not-touch: Stable checkout/data, runner/lock/release scripts, queues outside activated task, unrelated modules
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/projectFile.test.ts test/linkedVariationRecovery.test.ts
Depends: PF27-commands
Agent: assigned by runner
Output: validated checkpoint SHA(s), actual test output and planning/reports/PF27-persistence.md

## Goal
Persist variation metadata and revision/override state using existing authorized project save, autosave and backup services. Revalidate profile access in main. Use versioned optional sections where compatible; never adopt SQLCipher/new storage or convert real projects without the recorded G-DATA/G-MIGRATE scope. Back up atomically, preserve unknown sections, refuse newer formats safely.

## Numbered checkpoints (1-3 hours each; split if audit exceeds this bound)
1. Read relevant contracts and audit current symbols/tests plus completed prerequisites. Done when exact touched files, missing behavior, applicable source-acceptance lines, fixture expected results and gate status are recorded; do not redo verified earlier work.
2. Complete only the missing bounded slice described above. Done when: Real save/close/reopen and fault injection before/after each write boundary preserve master, overrides and unresolved conflicts; rolling and pre-migration backups restore with hashes; protected fixture scans find no plaintext names/content/temp/cache; Private Browsing creates no persistent backup.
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

