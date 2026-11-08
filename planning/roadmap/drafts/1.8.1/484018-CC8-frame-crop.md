# Task (DRAFT - activation audit required)

Status: draft
Id: 484018-CC8-frame-crop
Release: 1.8.1
Lane: A
Model: sonnet
Size: small
Owns: src/renderer/src/components/ timeline capture actions, src/main/ existing frame extraction integration, src/shared/ crop and derived recipe ops, test/ frame crop fixtures, docs/help/video/frame-capture.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership, queues outside activated task
Tests: npm run typecheck; targeted tests and concrete checks below; final full npm test and npm run build; native checks if touched
Depends: 484009-TL-compound-render; 484017-MC-preview-export; CC-2-and-CC-3-shipped
Output: validated checkpoint SHA(s), actual test output, journey evidence and report

## Goal
Extract frame at timeline playhead (including resolved compound/angle), open shared crop editor, save captured frame as project thumbnail or to bins/collections; reuse CC-2 crop and CC-3 decoder-accurate extraction. Do not overwrite original.

## Numbered checkpoints
1. Audit only this slice's current code, contracts, previous release evidence and benchmark gaps; record exact touched symbols, relevant existing tests and retained requirements. Done when missing behavior and regression-only behavior are separated and the bounded path list is recorded.
2. Implement the compatible missing slice using existing architecture. Done when: Known timecode export reference equals extracted frame under documented VFR timestamp rule; crop dimensions/orientation/colour and thumbnail/bin/collection save-close-reopen match; cancel/permission/lock scan passes with no protected plaintext/clipboard leak; harness screenshots.
3. Verify, document and commit. Done when real targeted/typecheck and final full test/build outputs are quoted; applicable export comparisons, failure/recovery and real harness screenshots are inspected, help/tutorial/coverage and map are current, and validated work is committed.

## Binding acceptance and rules
Read docs/MAP.md and every touched module README, existing security/project-state/media-access contracts, docs/spec/ux-guidelines.md, concept-model, derived-assets, timing/rendering/workspace-lifecycle specs. At activation replace provisional Owns with exact audited paths, then stay inside them. Each checkpoint is at most 1-3 hours; split before implementation if audit exceeds that bound, preserving all acceptance. Every applicable source requirement in source-acceptance.txt is binding; milestone names override old numbers, and future/deferred features are not authorized here.

Reuse existing scene/panel model, operation/undo layer, command registry, timebase, transport authority, shared components/tokens, Inspector, jobs, media resolvers, storage/encryption and cache ownership. One project; workspace/sequence/complexity switches never drop tracks, MIDI, plugins, automation, panels, effects or settings, interrupt recording or disrupt export. Media/product logic stays pure shared TypeScript behind platform adapters. Video-only never starts audio service; RT thread never waits on IPC/disk/locks/renderer or allocates. Source files are unchanged. Durable derived output AND recipe retained, including source ids/hash, operation/model version, parameters/seed/licence; preserve metadata/projection/stereo/colour/timecode/reel through derivatives and proxies.

Protected sources and derivatives (analysis, segments, thumbnails, backups, logs) never touch disk plaintext or shared caches; scope per-profile keyed identity without equality oracle (S1). Locked/hidden/decoy state remains invisible including detached windows and late jobs; Private Browsing retains no identifying history or backups. Test realistic protected/hidden/decoy/large and interrupted-recording fixtures (S3); never quarantine security/integrity/encryption/recovery/recording/parity tests. Audit D-005 affected paths; unsupported protected operations fail closed with an honest message.

Extend existing PQ-2 versioned format only: old files unchanged in behavior, unknown fields retained, newer-format refusal/read-only safe, pre-migration encrypted backup retained >=30 days, atomic write/verify/swap and crash recovery; restore creates a copy. I01 is conditional on recorded scope-specific G-DATA and G-MIGRATE approvals; absent approval keeps existing store, never converts user data. I04 reuses existing shared colour transforms and requires its E03/E06 evidence; no new colour engine. No new process/engine/GPU/media-service adoption; G-MEDIA/G-GPU/G-CAPTURE/G-TEXT/G-DOCS apply if their adoption is proposed. Approval is never inferred.

J4 filmmaker multicam/timeline editing is the primary journey; preserve passing J1/J2/J3/J6/J7 and all other currently possible stages. Feature UI ships its own current docs/help page with use, shortcuts, limits/troubleshooting, inspected real app-harness screenshots and COVERAGE entry; newly possible stage ships a truthful fixture tutorial. Shared UX names/gestures/undo and Quick/Standard/Pro data visibility, searchable commands, keyboard/list alternatives, pseudo-locale, reduced motion and 100/150/200% DPI apply; variant needs written reason. No fake controls or unsupported claims.

All three platforms: Windows/macOS/Linux targeted CI/build/test and applicable launch/harness evidence; explicitly label tested versus unverified. CPU/low-end proxy path, measured capacity, prioritized RT/live/interaction over background work; never a fixed angle count or real-time 32K promise. No cloud upload or new network service. Licence-sensitive candidates (audio correlation libraries/models, timecode parsers, codecs and demo media) need docs/DEPENDENCIES.md licence evidence: MIT/BSD/Apache/zlib with notices; LGPL only dynamically linked and user-replaceable with terms; no GPL/AGPL product code without review and owner agreement. Never purchase/sign. Blocked-by-licence feature stays DEFERRED with interface and planning/roadmap/DEFERRED-FEATURES.md entry (reason, unblock, owner decision), never silently dropped. Codec/encoder/FFmpeg changes update CODEC-LICENSING.md and notices; never change defaults without owner.

Tests while working: npm run typecheck and only covering tests via node --import ./test/ts-hooks.mjs --test test/<actual-file>.test.ts (select/add exact files at audit). Existing anchors: timebase.test.ts, oplayer.test.ts, oplayerStore.test.ts, projectFile.test.ts, projectLifetime.test.ts, shortcuts.test.ts, timelineLayout.test.ts, timelineView.test.ts. Run full npm test and npm run build once before last task commit; native work additionally npm run test:native (via hardware wrapper on lane B). App/GPU/native checks use planning/hw.ps1 / planning/app/start.ps1 with isolated TEMP MONTAGE_USER_DATA/MM_DATA; inspect real screenshots and decoded export/audio comparisons. Never use stable checkout/data. Run docs:map and docs:map:check after source/contracts change. Preserve extra original-source checks where present (including twice-full-test requirement).

Commit rule: after relevant tests pass, commit each validated checkpoint on develop with '<release> <area>: <Id> ... (<Agent>)'; update STATE before each commit/stopping, HANDOFF/CHECKLIST at completed stage step, and report real command counts/failures/screenshots, journey status first, Agent, accepted findings and deferred risks. Report Result truthfully. No hand push/tag/publish; runner runs release-auto.ps1 only after gates. planning-only output itself is ignored and not committed.
