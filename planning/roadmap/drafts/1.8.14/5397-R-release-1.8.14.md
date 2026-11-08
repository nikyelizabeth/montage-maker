# Task (DRAFT - Lane A activation refresh required)

Status: draft
Id: R-release-1.8.14
Release: 1.8.14
Kind: release
Version: 1.8.14
Lane: A
Model: sonnet
Size: small
Owns: release metadata/docs and packaged artifact verification only; runner owns publishing
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; full npm test; npm run build; gate-specific checks below
Depends: prep-1.8.14; latest QA-1.8.14 Result: done
Agent: runner assigns
Output: validated SHA(s), actual gate evidence and report

## Goal
Runner-only release, never manual push/tag/publish or live Stable installation by agent.

## Numbered checkpoints
1. Verify prerequisites. Done when actual current task reports, commits, source coverage, gate approvals and platform status are recorded; stale version references are reconciled without assuming adoption.
2. Execute gate. Done when runner executes release-auto.ps1 -Version 1.8.14 with its unchanged checks, release-result.md records actual outcome, and is copied to planning/reports/R-release-1.8.14.md. Missing artifacts or critical/high safety/security/rendering/recording/plugin risk is not success; preserve previous release and incident/rollback procedure.
3. Record disposition. Done when actual commands/counts/failures, screenshots and independent findings are in report, STATE is updated, blocking fixes are tracked before the next gate, and validated changes committed. No inferred pass or weakened gate.

## Binding acceptance and commit rule
Read source-acceptance.txt and 00-overview.md routing plus current module README/contracts, docs/MAP.md, security, project-state, media-access and UX contracts before changes. Audit current implementation at activation and narrow Owns to exact files; never replace finished layers. Each checkpoint is at most 1-3h; split unfinished work before review without dropping acceptance.
Use existing operations/undo, jobs, lifecycle, storage and encryption. Sources remain unchanged; derived outputs AND versioned recipes retained. Persisted data has version/app metadata, atomic backup/refusal/unknown-field preservation; no destructive migration. Protected derivatives/metadata/temps never plaintext on disk or shared cache, per-profile authorization revokes on lock, diagnostics redact identifiers. Private Browsing writes no identifying history/backup. No new security policy or engine/process/store migration without recorded applicable owner gate (G-DATA/G-MIGRATE/G-MEDIA/G-GPU); approval of this roadmap is not adoption approval. No RT waits/IPC/disk/locks; recording/live outrank offline work; video-only never starts audio.
All applicable acceptance in preserved sources is binding, not blanket authorization of future features. Proprietary-safe licence policy: no GPL/AGPL product bundling absent reviewed owner agreement; LGPL only dynamically linked/user-replaceable with terms/notices. Record dependencies/notices; codec changes update CODEC-LICENSING. Blocked licences retain interface plus DEFERRED-FEATURES entry and report; never purchase/sign/install reference software/create accounts.
Acceptance covers Windows/macOS/Linux; record CI/tests/artifact launch evidence or honest platform gap, never infer a pass. Use isolated TEMP MONTAGE_USER_DATA/MM_DATA; hardware/app/native checks through planning/hw.ps1. UI uses shared tokens/components, i18n, logical CSS, accessibility and consistent gestures/undo; studio variant needs written reason. User-visible changes include current help/COVERAGE, real harness screenshots and truthful tutorial for each newly possible journey stage. Preserve every passing journey and source metadata, strip privacy metadata only on chosen delivery.
Run npm run typecheck plus relevant tests during work; full npm test and npm run build before final task commit, affected native tests when applicable. Regenerate/check docs:map after source/contracts change. Never quarantine security/encryption/integrity/recovery/recording/parity tests. Record flaky fail-then-pass in docs/FLAKY.md. Report journey status first, exact commands/counts/failures, Agent, screenshots, decisions and deferred risks. Update STATE before every commit and stopping. Commit each validated checkpoint on develop: `1.8.14 <area>: <Id> ... (<Agent>)`; no push/tag/publish by hand. Runner handles release.
