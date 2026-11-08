# Task (DRAFT - activation audit required)

Status: draft
Id: subject-timed-consumers
Release: 1.8.18
Lane: A
Model: sonnet
Size: small
Owns: src/shared/, src/main/, src/renderer/src/, test/, docs/help/video/, docs/help/music/
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; queues outside activated task
Tests: npm run typecheck; relevant existing targeted tests after audit; new focused fixtures named below; full npm test and npm run build before final checkpoint; docs:map/check after source or contract changes
Depends: subject-visual-consumers
Output: final validated commit SHA(s), actual command output and planning/reports/<Id>.md
Journey: PF2-8 captions/audio cues/attach-anything supported targets; J2 stage3/J4 sound

## Goal
Attach existing captions and audio cues to the same subject through validated operations/relationship graph. Keep caption timing separate from geometry and audio cue timing separate from RT processing. Reuse existing timing conversion and attachment mechanism; no second subject graph.

## Numbered checkpoints
1. Audit current implementation, source-acceptance ledger, touched module contracts and completed prerequisites. Done when exact missing symbols, files, test commands, fixtures and any waiting gate are recorded; never redo verified work. New test filenames are planned until created, not claims of existing coverage.
2. Implement the bounded goal using existing architecture. Done when: Fixture includes one caption, one audio cue and a graphic on same subject across trim/retime and save/reopen; corrected track does not silently change authored cue/text times. Attach/detach/undo/redo and deleted/offline subject behave explicitly. Combined playback/export timestamps meet existing parity tolerance; video-only fixture never starts audio service. Help/screenshots cover reachable controls.
3. Verify, document and commit. Done when relevant targeted tests/typecheck and final full suite/build outputs are quoted; actual app checks cover behavior unit tests cannot show, help/tutorial/COVERAGE are current, map is checked after changes, and only validated owned files are committed. New pure logic gets focused tests; no tests merely mirroring trivial text edits.

## Required focused evidence
Create focused task-named test fixtures for the acceptance cases above; record exact runnable node --import ./test/ts-hooks.mjs --test test/<actual-file>.test.ts command after creation. Retain baseline keyframes/timebase/VOR/private-render coverage when their contracts are touched.
Hardware/app checks use powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/<actual-check>.mjs; isolated MONTAGE_USER_DATA/MM_DATA under TEMP only. No owner by-eye substitute.

## Binding acceptance and execution
Read docs/MAP.md and the README/contracts of each touched module before edits; narrow Owns to audited files/symbols. Preserve functions and existing compositing X1-X5, project state/media access/security brokers. Follow current timing/rendering/ux-guidelines contracts, reuse jobs, operations/undo, shared components/tokens and model/cache services. Each checkpoint is at most 1-3h; split further before implementation if necessary without losing acceptance.

All applicable requirements in source-acceptance.txt are binding; milestone names/current release map override historical versions. Windows/macOS/Linux must compile and pass applicable tests or record an honest platform gap. Protected frames, OCR, identities, tracks, masks, reports, derivatives, caches, backups and logs never reach plaintext disk or shared caches; isolate profiles/hidden/decoy state, revoke work on lock. No cloud detection, purchases, keys in workers/logs or DRM bypass. New model weights/runtime/code licences are separate; no GPL/AGPL product bundling without review and owner agreement, LGPL only dynamic/replaceable with obligations. Unshippable feature is DEFERRED with interface retained and planning/roadmap/DEFERRED-FEATURES.md entry (reason, unblock, owner decision), not silently deleted. Any codec/FFmpeg change updates docs/CODEC-LICENSING.md and notices; defaults unchanged without owner.

Same project across studios: switching never alters content, stops recording or interrupts export. Video-only never starts audio service; RT callback never waits on IPC/disk/locks. Persisted additions obey formatVersion/writer version, unknown-field retention, newer-version refusal, encrypted atomic backup/migration/restore rules. Derived assets retain actual outputs plus source/hash/model/version/parameters/seed/licence recipe, invalidation and Compare/Revert/Relink/Recreate where meaningful. Main revalidates every untrusted input and review state. Ordinary undoable operations, explicit preview/apply, no fake controls.

No new process/engine/store or production replacement without recorded applicable G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-CAPTURE/G-TEXT/G-DOCS approval. Missing approval leaves current system active; independent compatible work continues. I04 reuses approved colour transforms, never authorizes a replacement; T03 accompanies every affected slice. Temporary flags have docs/FLAGS.md owner/purpose/retirement; recovery fallbacks stay.

Every visible feature ships current help/COVERAGE and real isolated app-harness screenshots; newly possible journey stages ship truthful tutorials. Follow UX consistency, accessibility/keyboard/list alternative, i18n/logical CSS and Quick/Standard/Pro content-preservation rules; studio variant requires written reason. Label tested vs unverified; never invent passes or benchmark scores.

Commit rule: after relevant tests pass, commit each validated checkpoint on develop with "<release> <area>: <Id> ... (<Agent>)"; update STATE before each commit and before stopping. Full npm test and npm run build before last task checkpoint; affected native checks through hardware wrapper. Regenerate/check docs:map after source/contract changes. Quote real outputs, screenshot paths, accepted review findings/deferred risks, journey status first, Agent and final SHA(s) in report. Never quarantine encryption, security, integrity, recovery, recording or parity tests. Never edit main/stable checkout/data, runner/release scripts, hand publish/push/tag; runner alone releases.

