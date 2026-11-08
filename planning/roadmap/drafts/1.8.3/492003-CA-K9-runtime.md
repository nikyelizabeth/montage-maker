# Task (DRAFT - activation audit required)

Status: draft
Id: CA-K9-runtime
Release: 1.8.3
Lane: A
Model: sonnet
Size: small
Owns: affected existing src/shared/, src/main/, src/preload/, src/renderer/ contracts/implementation only; matching test/; docs/help/; docs/journeys/; docs/spec/; docs/MAP.md; docs/HANDOFF.md; docs/CHECKLIST.md; docs/DEPENDENCIES.md; docs/FLAGS.md; docs/DEBT.md; planning/roadmap/DEFERRED-FEATURES.md (exact file allowlist required before activation)
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; queues outside activated task
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/text.test.ts test/textTrack.test.ts test/mediaIndex.test.ts (select relevant files; add new feature fixture tests); full npm test and npm run build before final commit
Depends: CA-contract-audit
Agent: runner assigns
Output: final validated commit SHA(s), report and evidence
Coverage: K9

## Goal
Reuse model manager and current Transcriber registration; licence-reviewed local executable/model downloaded only on user request as cancellable jobs, pinned publisher SHA-256, size shown, bounded retry, CPU fallback and optional GPU. No cloud transcription.

## Numbered checkpoints
1. Audit this slice's existing code, contracts, prior evidence and source ledger, then narrow ownership and tests. Done when missing symbols/behavior and fixture expectations are explicit and dependency evidence recorded; no already-complete behavior is rebuilt.
2. Implement this bounded compatible slice. Done when: Tamper, offline, cancel, lock/profile switch and retry fixtures; no download on startup, no plaintext protected audio/transcript/cache.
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

## Preservation: original held task VERBATIM
Release routing is 1.8.3 and the current gate files; historical queue/release-note paths below are provenance, never edit held/live queues from a draft. Every acceptance line remains binding, including original full npm test twice, real export comparison and screenshots. Current stricter protected-font/path/licensing policy overrides permissive historical wording; current commit subject includes agent. Other slices for this ID collectively satisfy the original.

# Task

Status: queued
Model: sonnet
Id: K9-auto-captions

## Goal: Automatic captions (owner request 2026-11-03 16:17, for 1.6.2)
Speech to text using a local engine downloaded at run time on demand (e.g. whisper.cpp release binary + a small model, pinned by publisher digest, bounded retries, like the llama runtime; off until the user turns captions on; GPU when available, CPU fallback). Wire it into the existing transcript hook (shared/mediaIndex.ts Transcriber, TRANSCRIPT_SEGMENTS). Captions become text-track items (editable, styled, timed by word/segment), burn in on export or export SRT/VTT alongside. Language auto/selected. Protected media: transcripts stored under the item's protection, never in plain caches. Measure speed on CPU/GPU. If the binary/model route is not reachable from the PC, report blocked with what was tried.

- Commit: `Captions: automatic speech-to-text captions`.
- Release note goes into planning/queue/0570-9ay-prep-1.6.2.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
