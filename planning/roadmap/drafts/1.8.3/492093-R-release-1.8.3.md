# Task (DRAFT - release gate)

Status: draft
Id: R-release-1.8.3
Release: 1.8.3
Lane: A
Model: sonnet
Size: medium
Owns: release-scoped reports/evidence, docs/HANDOFF.md, docs/CHECKLIST.md, docs/FLAKY.md, docs/HEALTH.md; bounded fixes require explicit allowlist at activation
Must-not-touch: stable checkout/data; runner scripts; unrelated code; no manual publish/push/tag
Tests: full typecheck/test/build and applicable native/harness/security/recovery/parity/platform checks; see checkpoint 2
Depends: prep-1.8.3
Agent: runner assigns
Output: gate verdict, actual commands/counts, findings and final commit SHA(s)
Kind: release
Version: 1.8.3

## Goal
Runner-only release task; never execute hand publication/push/tag/install from an agent.

## Numbered checkpoints
1. Verify predecessor evidence and exact release diff/scope. Done when dependency gate is satisfied with real output, source/feature coverage and isolated fixture manifest recorded.
2. Execute gate. Done when: Runner release-auto.ps1 -Version 1.8.3 succeeds after latest QA done; copy planning/release-result.md into report. Failed/missing gate blocks release, no manual bypass.
3. Record verdict. Done when report leads with journey status, quotes actual outputs/failures, records screenshots/platform limitations/deferrals and Agent, STATE is current and validated tracked work committed per binding commit rule. No inference of approval.

## Binding acceptance and execution
Read docs/MAP.md and each touched module README/contract, docs/SECURITY.md, relevant timing/lifecycle/text/render contracts and source-acceptance.txt before edits. Narrow Owns to exact audited files at activation; never redo verified earlier work. Keep changes to 1-3h; split unfinished implementation before review without losing acceptance.
Reuse current TextSpec, operation registry/undo, timed scripts, document links, shared presets, jobs, analysis cache and media resolvers. No second engine/store/canvas/clock. Pure shared logic has no Electron/Node dependency. I04 uses existing shared colour transforms after E03/E06 evidence; T03 validates integration. Any replacement requires recorded applicable G-TEXT/G-DOCS/G-CAPTURE/G-DATA/G-MIGRATE/G-MEDIA/G-GPU owner approval. Absent approval retains existing implementation and permits independent compatible tasks.
Protected source and derivatives, transcripts, documents, thumbnails, indexes, presets, settings and backups remain encrypted and profile-local; no plaintext disk/shared cache, hidden-profile disclosure or equality oracle. Lock/profile change cancels stale work. Logs contain no content/keys/tokens/protected names. Unsupported protected processing fails closed. Local-first; RH-3 per-job authorized cloud processing requires supported secure adapter and explicit consent, never labelled E2E processing; Standard cloud is non-protected only. No cloud implementation authorized by this draft.
Normal operations preview/apply/undo; sources unchanged; actual nondeterministic outputs plus recipes/version/seed/licence retained. Persisted formats preserve unknown fields, atomic backups and safe newer-version refusal. No production conversion inferred. Video-only never starts audio service; no RT waits on disk/IPC/locks; workspace switches preserve recordings/plugin state/content.
New UI uses ux-guidelines/shared components/tokens and shared gestures/undo names, search/Inspector/right-click where applicable; written reason for studio variant. Quick/Standard/Pro never changes/hides data. i18n, logical CSS, keyboard/screen-reader access, reduced motion and real app-harness screenshots required. Every changed user-visible feature ships current docs/help page/COVERAGE and truthful tutorial for each newly possible stage; consolidated help task does not postpone feature completion.
All Windows/macOS/Linux paths compile/test; platform smoke/artifacts gated, tested vs unverified labelled. Hardware/harness through planning/hw.ps1 with isolated TEMP data; no stable data. Never quarantine or weaken security/encryption/integrity/recovery/recording/parity tests.
Proprietary distribution policy: licence-review code AND model weights/binaries/fonts/assets before selection; no GPL/AGPL linked/bundled without owner-approved agreement; LGPL only dynamic and user-replaceable with terms/notices. Record docs/DEPENDENCIES.md. If blocked, preserve interface, mark DEFERRED in planning/roadmap/DEFERRED-FEATURES.md with reason/unblocks/owner decision and report; never silently remove. No purchase/account/install/signature by agents. New codec/encoder/FFmpeg build changes update CODEC-LICENSING and notices; no export-default/build switch without owner decision.
Commit rule: commit each validated checkpoint on develop, subject '<release> <area>: <Id> ... (<Agent>)'; update STATE before each commit and stopping, HANDOFF/CHECKLIST when stage completes; quote actual outputs and record Agent/results/screenshots/findings/deferred risks. No hand publish/push/tag; runner owns release. Draft planning files themselves remain uncommitted.
