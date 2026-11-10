# Task
Status: proposed
Model: sonnet
Agents: claude
Id: REVIEW-1.6.13
Release: 1.6.13
Requested: 2026-11-10 (PLAN-1.6.13-expand; manager places)
Lane: A
Size: small
Depends: QB-benchmark, ARCH-T01; all activated compatible feature reports; gated adoption remains deferred, not a release prerequisite
Owns: planning/reports/, docs/ release evidence; bounded fix follow-ups only
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL in proprietary builds; no purchases
Tests: typecheck; targeted audited feature tests; full npm test and npm run build at final checkpoint; native/harness where applicable
Start-NOW: no
Cursor-suitable: no
Architecture status: APPROVED IMPLEMENTATION
Slice: GATE
CSV/inventory: see 00-INDEX.md coverage table
Preservation: refreshed from planning/roadmap/drafts/1.6.13/3796-REVIEW-1.6.13.md; every source-acceptance line remains acceptance; extend existing D1a/L1/L7/Library analysis — never a second manager/cache/player/assistant

# Goal
Review all release commits vs prior release and every source criterion security first; sonnet whole-stage qa-engineer review per CURRENT-RULES; fix small findings followups before QA

## Checkpoints
1. Audit current implementation, source acceptance and module contracts for this slice. Done when exact symbols, missing behavior, fixture expectations, prerequisite reports and covering test commands are recorded; narrow Owns before code; never repeat verified work.
2. Complete one compatible missing slice, 1-3h maximum. Done when: 100 percent acceptance coverage no critical/high; accepted findings deferred risks recorded. If more than3h remains, expand into bounded dependency-ordered tasks BEFORE activation and retain all acceptance; unfinished controls hidden. Programme items below represent only one checkpoint, never completion of their entire multi-task estimate.
3. Verify/document/commit. Done when actual relevant test/typecheck/final full-suite/build output is quoted, applicable real harness screenshots inspected, help/tutorial/traceability complete, remaining bounded checkpoints enumerated and validated work committed under the binding rule.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse model manager, assistant ops/approval/undo, Player, jobs, Library analysis, tokens.
- No protected plaintext on disk/shared cache; keys only OS credential / existing sealed cloud.bin path; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; model code/weights licences reviewed separately before bundling; unreviewed weights not shipped.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "1.6.13 <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done. AI routing is 1.6.25 — out of scope. No unrestricted tool calls. Local-first; loopback-only local endpoints by default.
- S1/S2/S3 + RH-1/RH-3 from draft binding apply; current L7 protected-input refusal stays until approved safe path.

## Source acceptance (preserved from draft)
Read source-acceptance.txt and inventory-scope.csv: every applicable requirement line is acceptance; current milestone wins over historical versions. Future/deferred features never implicitly approved. Read docs/MAP.md and touched module README/contracts; narrow Owns to exact paths/symbols and targeted test filenames at activation. Pure core has no Electron/Node/UI; typed versioned IPC/platform interfaces; never bypass security/project-state/media access. Reuse current model manager, assistant operation/approval/undo layer, Player, jobs, Library analysis and design tokens.
S1: per-profile key domains/keyed blob ids, no global hashes/equality oracle/dedupe across profiles. Protected inputs/outputs/indexes/prompts/thumbnails/temp/backups never plaintext disk/shared cache. S2: durable actual AI output AND recipe source ids/hashes/model/runtime/version/parameters/seed/licence. Replay uses retained output; recreate is new generation; stale detection Compare/Revert/Relink/Freeze/Unfreeze where meaningful. S3: realistic large encrypted Libraries hidden/decoy incomplete recordings kill/restore/rollback fixtures. Originals never overwritten.
No production data/engine replacement without explicit scoped owner G-DATA/G-MIGRATE/G-MEDIA/G-GPU. Flags never authorize irreversible migration. G-TEXT/G-DOCS/G-CAPTURE apply. Existing FFmpeg/preview/data implementations remain; unsupported protected paths fail closed. RH-3 cloud modes exact labels, per-job consent where authorized; current cloud protected refusal stays until an approved safe implementation exists. AI routing/advanced AE-7..12/take-stack editor/web edition remain later. No unrestricted tool calls.
Lazy optional size-shown pinned licence-reviewed models, nothing at install; CPU fallback or clear needs-GPU alternative. No automatic upload. RT callback never IPC/disk/locks/allocation or synchronous logs; video-only never starts audio. Recordings/live always prioritized over optional AI. Same project/workspace switching preserves all content/recording/plugin state/exports.
New UI follows ux-guidelines shared components/tokens/gestures/shortcuts/undo; variant written reason. Quick/Standard/Pro never hide data/change content. Each visible feature ships current docs/help page COVERAGE entry inspected REAL app-harness screenshots; new journey stage tutorial. Journey mapping: J6 writing/table-read; J1 Music analysis; J2/J3 planning; J4 ingest/scene/search; J5 discovery; infrastructure protects all journeys. No assumed future editor before G-DOCS.
PQ-2 EN-3 durable formats version/writer version unknown fields atomic backups verify swap newer refusal; caches rebuilt, opaque plugin state retained verbatim. Protected backups encrypted, no Private Browsing history/backup. RH-1 pre-migration backups at least30 days, restore copy, tested downgrade, no user-data automatic rollback. No purchases/install/accounts/legal conclusions; separate code/model licence checks; codec/FFmpeg changes update CODEC-LICENSING/notices no export-default switch.
Windows/macOS/Linux CI/build/tests/artifacts acceptance; tested vs unverified explicit; missing keyring/basic_text refuses secrets. Isolated TEMP MONTAGE_USER_DATA/MM_DATA only. Hardware via planning/hw.ps1. No stable checkout/data/master/tags edits. No runner/release-script edits.
Checks: npm run typecheck plus node --import ./test/ts-hooks.mjs --test test/<audited-file>.test.ts while working; replace placeholder with actual covering files before code. Full npm test and npm run build before LAST task commit; native tests/build for affected native/audio. Real app harness only relevant UI, inspect output; regenerate/check docs:map after source/contracts changes. Never quarantine security/encryption/integrity/recovery/recording/parity. Reviews only applicable design/whole-stage gates per CURRENT-RULES; never infer approval.
Commit rule: commit each validated checkpoint on develop as "1.6.13 <area>: <Id> ... (<Agent>)" after relevant tests; update STATE before commit/stop. Report Agent, journey status first, SHA(s), actual commands/output/counts/failures/screenshots/platform gaps accepted findings deferred risks. Runner alone publishes/pushes/tags.
