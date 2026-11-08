# Task (DRAFT - refresh on Lane A before activation)

Status: draft
Id: R-release-1.8.19
Release: 1.8.19
Lane: A
Model: sonnet
Size: small
Owns: planning/reports/R-release-1.8.19.md only (runner owns release execution)
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, planning queues outside activated task
Tests: npm run typecheck; targeted feature/regression tests named below; full npm test and npm run build before final task commit; native and platform checks when affected
Depends: prep-1.8.19, QA-1.8.19
Output: validated commit SHA(s), actual check output and report
Kind: release
Version: 1.8.19

## Goal and acceptance
Kind: release; Version: 1.8.19. Runner executes release-auto.ps1 after latest successful QA/prep; no agent push/tag/publish or edits to automation. Preserve Windows + Linux/macOS artifact/update policy and no unsafe platform uploads.

## Numbered checkpoints
1. Audit current implementation, module contracts and latest journey/benchmark evidence; narrow ownership to exact files and identify runnable test commands. Done when missing behavior, preserved behavior, fixtures and source acceptance mapping are recorded without repeating verified work.
2. Complete this bounded slice, splitting before implementation if a checkpoint exceeds 1-3h. Done when: Copy actual planning/release-result.md to report; verify runner result/artifact evidence and record failures honestly. No bypass of automatic gates or Stable data.
3. Validate and document the result. Done when actual required outputs/failures/counts, real app screenshots where relevant, help/tutorial updates, map check and platform limitations are in report; validated checkpoint committed under the rule below.

## Binding acceptance and execution
Read source-acceptance.txt in this draft: applicable source lines are acceptance; historical numbers resolve by milestone in RELEASE-MAP. Refresh this draft against live code before activation; replace candidate ownership with exact paths, preserve already verified work, and split any checkpoint exceeding 1-3h before REVIEW/QA. No automatic production adoption or new security policy: G-DATA/G-MIGRATE/G-MEDIA/G-GPU and capture/text/document gates require recorded scoped owner approval where applicable. Existing implementation remains active without it.
Read docs/MAP.md, touched module READMEs, docs/SECURITY.md, central security/project-state/media-access and lifecycle contracts. Reuse Library import/index/dedupe/encryption/jobs, central project operations, profile authorization and unified Player. No parallel import engine, key store, player or always-on service. No keys/credentials in shell arguments, helper, logs or audio service. No protected plaintext disk/shared cache, filenames or profile metadata before authorization. Hidden profiles never enumerated; decoy authentication reveals decoy only; main revalidates authorization on every operation and after lock/profile changes. Existing recovery fallbacks remain. Never quarantine security, encryption, data-integrity, project-recovery, recording-safety or preview/export tests.
Sources never modified/moved/deleted; metadata, source attribution and hashes preserved. Copy vs reference is explicit: external references remain unencrypted. No surprise Timeline insertion or active-project replacement. Video-only never starts native audio. Workspace switching preserves every studio's data, plugin state, recording and export. Persisted records use existing versioned atomic writes, newer-format refusal, unknown-field preservation, backups and encrypted restore contracts; Private Browsing persists no identifying history.
UI follows docs/spec/ux-guidelines.md and shared tokens/components, command registry, focus/accessibility and consistent undo names. Variants require a written reason. Quick/Standard/Pro never hide data or change content. Every changed user-visible feature ships current docs/help page, COVERAGE entry and real isolated app-harness screenshots; newly possible journey stages ship truthful tutorials. New strings use existing i18n, plurals/placeholders, locale formats and logical CSS; pseudo-locale QA.
All three platforms retain build/test/smoke acceptance; Explorer shell integration is Windows-only and must be labelled honestly on Linux/macOS, whose ordinary import/player paths remain functional. No new Finder/Nautilus adapter is implied. Linux basic_text/unavailable encryption refuses protected secrets. Hardware/app checks use planning/hw.ps1 and isolated TEMP MONTAGE_USER_DATA/MM_DATA.
No new third-party dependency without licence inventory in docs/DEPENDENCIES.md/notices: MIT/BSD/Apache/zlib acceptable with obligations; LGPL only dynamically linked and replaceable; GPL/AGPL requires licence review and owner-approved agreement. Never purchase/sign/create accounts/install reference software. Blocked licensing feature is DEFERRED with its interface retained and a DEFERRED-FEATURES row (reason, unblocker, owner decision), never silently removed. Codec/build changes update CODEC-LICENSING/notices without changing defaults. No cloud/web scope here; RH-3 applies if subsequently proposed, never automatic upload. RH-2 treats external shell requests as untrusted, with least privilege, no inherited secrets and brokered grants.
Commit rule: after relevant checks pass, commit each validated checkpoint on develop as '<release> Connect: <Id> ... (<Agent>)'; update STATE before every commit and stopping. Quote actual outputs/counts/failures and platform limitations in report; record accepted independent-review findings and deferred risks. Run targeted tests/typecheck while working; full npm test/build once before final task commit; native checks if affected. Regenerate/check docs:map after source/contracts change. No stable checkout/data, manual push/tag/publish or runner edits. Runner alone releases.
