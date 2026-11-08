# Task (DRAFT - activation audit required)

Status: draft
Id: CA-debt-flags
Release: 1.8.3
Lane: A
Model: haiku
Size: small
Owns: affected existing src/shared/, src/main/, src/preload/, src/renderer/ contracts/implementation only; matching test/; docs/help/; docs/journeys/; docs/spec/; docs/MAP.md; docs/HANDOFF.md; docs/CHECKLIST.md; docs/DEPENDENCIES.md; docs/FLAGS.md; docs/DEBT.md; planning/roadmap/DEFERRED-FEATURES.md (exact file allowlist required before activation)
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; queues outside activated task
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/text.test.ts test/textTrack.test.ts test/mediaIndex.test.ts (select relevant files; add new feature fixture tests); full npm test and npm run build before final commit
Depends: CA-take-stacks, CA-rough-cut-apply, CA-podcast-camera-export
Agent: runner assigns
Output: final validated commit SHA(s), report and evidence
Coverage: MT-1 MT-3

## Goal
Recheck DEBT D-003/D-007 only for changed UI/shared modules: one bounded extraction if measured benefit and preservation tests, otherwise explain no relevant debt. Retire only flags whose gates passed; register new flags with owner/purpose/retirement.

## Numbered checkpoints
1. Audit this slice's existing code, contracts, prior evidence and source ledger, then narrow ownership and tests. Done when missing symbols/behavior and fixture expectations are explicit and dependency evidence recorded; no already-complete behavior is rebuilt.
2. Implement this bounded compatible slice. Done when: No new boundary/complexity regression; unchanged gestures/errors/saved data; no recovery fallback removed. Carry D-005 path audits into QA, never cleanup away a security constraint.
3. Verify and document. Done when relevant fixture tests, typecheck and final full suite/build pass with actual output, real affected harness checks/screenshots inspected, help/tutorial/traceability updated, docs:map regenerated/checked after source/contract changes, and validated work committed. Split if scope cannot fit 1-3h; never claim a partially working feature is complete.

Journey: captions J2/J4/J7; podcast J3; script/boards J6; musical takes J1 (apply only this slice's affected stages).

## Binding acceptance and execution
Read docs/MAP.md and each touched module README/contract, docs/SECURITY.md, relevant timing/lifecycle/text/render contracts and source-acceptance.txt before edits. Narrow Owns to exact audited files at activation; never redo verified earlier work. Keep changes to 1-3h; split unfinished implementation before review without losing acceptance.
Reuse current TextSpec, operation registry/undo, timed scripts, document links, shared presets, jobs, analysis cache and media resolvers. No second engine/store/canvas/clock. Pure shared logic has no Electron/Node dependency. I04 uses existing shared colour transforms after E03/E06 evidence; T03 validates integration. Any replacement requires recorded applicable G-TEXT/G-DOCS/G-CAPTURE/G-DATA/G-MIGRATE/G-MEDIA/G-GPU owner approval. Absent approval retains existing implementation and permits independent compatible tasks.
Protected source and derivatives, transcripts, documents, thumbnails, indexes, presets, settings and backups remain encrypted and profile-local; no plaintext disk/shared cache, hidden-profile disclosure or equality oracle. Lock/profile change cancels stale work. Logs contain no content/keys/tokens/protected names. Unsupported protected processing fails closed. Local-first; RH-3 per-job authorized cloud processing requires supported secure adapter and explicit consent, never labelled E2E processing; Standard cloud is non-protected only. No cloud implementation authorized by this draft.
Normal operations preview/apply/undo; sources unchanged; actual nondeterministic outputs plus recipes/version/seed/licence retained. Persisted formats preserve unknown fields, atomic backups and safe newer-version refusal. No production conversion inferred. Video-only never starts audio service; no RT waits on disk/IPC/locks; workspace switches preserve recordings/plugin state/content.
New UI uses ux-guidelines/shared components/tokens and shared gestures/undo names, search/Inspector/right-click where applicable; written reason for studio variant. Quick/Standard/Pro never changes/hides data. i18n, logical CSS, keyboard/screen-reader access, reduced motion and real app-harness screenshots required. Every changed user-visible feature ships current docs/help page/COVERAGE and truthful tutorial for each newly possible stage; consolidated help task does not postpone feature completion.
All Windows/macOS/Linux paths compile/test; platform smoke/artifacts gated, tested vs unverified labelled. Hardware/harness through planning/hw.ps1 with isolated TEMP data; no stable data. Never quarantine or weaken security/encryption/integrity/recovery/recording/parity tests.
Proprietary distribution policy: licence-review code AND model weights/binaries/fonts/assets before selection; no GPL/AGPL linked/bundled without owner-approved agreement; LGPL only dynamic and user-replaceable with terms/notices. Record docs/DEPENDENCIES.md. If blocked, preserve interface, mark DEFERRED in planning/roadmap/DEFERRED-FEATURES.md with reason/unblocks/owner decision and report; never silently remove. No purchase/account/install/signature by agents. New codec/encoder/FFmpeg build changes update CODEC-LICENSING and notices; no export-default/build switch without owner decision.
Commit rule: commit each validated checkpoint on develop, subject '<release> <area>: <Id> ... (<Agent>)'; update STATE before each commit and stopping, HANDOFF/CHECKLIST when stage completes; quote actual outputs and record Agent/results/screenshots/findings/deferred risks. No hand publish/push/tag; runner owns release. Draft planning files themselves remain uncommitted.
