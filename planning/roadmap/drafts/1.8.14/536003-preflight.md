# Task (DRAFT - Lane A activation refresh required)

Status: draft
Id: XR-preflight
Release: 1.8.14
Lane: A
Model: haiku
Size: small
Owns: src/shared/vor/plan.ts, src/shared/outputLimits.ts, src/shared/resources/, src/main/scheduler.ts, src/main/hardware.ts, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted audited tests via node --import ./test/ts-hooks.mjs --test test/<file>.test.ts; full npm test and npm run build before last commit; see checkpoints
Depends: XR-PQ8; implementation requires XR-feasibility go and applicable recorded adoption approvals
Agent: runner assigns
Output: validated commit SHA(s), evidence report, screenshot paths where applicable

## Goal
Extend existing safe size arithmetic and preflight to actual working precision, channels, buffers, halo, temporal window, decode allocations, worker concurrency, output and encrypted-cache overhead. Separate the seven capability stages; never simply raise RES_MAX. Register vendor-specified/detected/tested format/encoder limits and failure fallback. Reserve RAM/VRAM/disk before work and recheck while running; conservative compressed-intermediate estimates cannot promise a compression ratio. Offer lossless compression/reduced deliverables. No whole-frame >16K assembly unless preflight proves room.

## Numbered checkpoints
1. Audit and bind scope. Done when current code/tests/contracts, latest benchmark/journey gaps, exact ownership and fixture hashes/commands are recorded; missing prerequisites are explicit and verified work is reused.
2. Deliver this bounded slice. Done when overflow/nonfinite/negative sizes, >2^31 byte products, float RGBA, low-memory/VRAM/disk, concurrent jobs and mid-job exhaustion tests reject safely or reduce tiles/workers; encoder tests retain actual codec limits. Measurements stay within feasibility budgets.
3. Validate and document. Done when relevant checks and final full tests/build have actual quoted output, source/contract map checks pass if changed, help/tutorial/screenshots are current where applicable, and the validated checkpoint is committed with report/STATE updated.

## Binding acceptance and commit rule
Read source-acceptance.txt and 00-overview.md routing plus current module README/contracts, docs/MAP.md, security, project-state, media-access and UX contracts before changes. Audit current implementation at activation and narrow Owns to exact files; never replace finished layers. Each checkpoint is at most 1-3h; split unfinished work before review without dropping acceptance.
Use existing operations/undo, jobs, lifecycle, storage and encryption. Sources remain unchanged; derived outputs AND versioned recipes retained. Persisted data has version/app metadata, atomic backup/refusal/unknown-field preservation; no destructive migration. Protected derivatives/metadata/temps never plaintext on disk or shared cache, per-profile authorization revokes on lock, diagnostics redact identifiers. Private Browsing writes no identifying history/backup. No new security policy or engine/process/store migration without recorded applicable owner gate (G-DATA/G-MIGRATE/G-MEDIA/G-GPU); approval of this roadmap is not adoption approval. No RT waits/IPC/disk/locks; recording/live outrank offline work; video-only never starts audio.
All applicable acceptance in preserved sources is binding, not blanket authorization of future features. Proprietary-safe licence policy: no GPL/AGPL product bundling absent reviewed owner agreement; LGPL only dynamically linked/user-replaceable with terms/notices. Record dependencies/notices; codec changes update CODEC-LICENSING. Blocked licences retain interface plus DEFERRED-FEATURES entry and report; never purchase/sign/install reference software/create accounts.
Acceptance covers Windows/macOS/Linux; record CI/tests/artifact launch evidence or honest platform gap, never infer a pass. Use isolated TEMP MONTAGE_USER_DATA/MM_DATA; hardware/app/native checks through planning/hw.ps1. UI uses shared tokens/components, i18n, logical CSS, accessibility and consistent gestures/undo; studio variant needs written reason. User-visible changes include current help/COVERAGE, real harness screenshots and truthful tutorial for each newly possible journey stage. Preserve every passing journey and source metadata, strip privacy metadata only on chosen delivery.
Run npm run typecheck plus relevant tests during work; full npm test and npm run build before final task commit, affected native tests when applicable. Regenerate/check docs:map after source/contracts change. Never quarantine security/encryption/integrity/recovery/recording/parity tests. Record flaky fail-then-pass in docs/FLAKY.md. Report journey status first, exact commands/counts/failures, Agent, screenshots, decisions and deferred risks. Update STATE before every commit and stopping. Commit each validated checkpoint on develop: `1.8.14 <area>: <Id> ... (<Agent>)`; no push/tag/publish by hand. Runner handles release.
