# Task (DRAFT - Lane A activation audit required)

Status: draft
Model: sonnet
Id: PM-collect-write
Release: 1.8.21
Lane: A
Size: small
Depends: PM-collect-graph
Owns: src/main/projects.ts, src/main/storage.ts, src/main/jobs.ts, docs/help/projects/, test/pmCollect.test.ts
Must-not-touch: stable checkout/data; runner/release/watch/lock scripts; unrelated modules; queues outside activated task
Tests: npm run typecheck; targeted feature tests in Owns (new files to create); npm test and npm run build before last commit; applicable native/hardware via planning/hw.ps1
Output: validated commit SHA(s), actual outputs, report and applicable screenshots

## Goal
P4/NF-12 folder/zip collect with copied/relinked paths, full sources or used portions with handles, optional proxies, estimate/progress/cancel/missing report on current jobs/render path.

## Task-specific acceptance
Done when: Archive reopens without original folder, handles/proxy mapping verified, kill/cancel/disk-full no damaged original or falsely completed archive. Preserve full P4 original below.

Journey stage served: J1 stage 8; J4 stage 8.
Estimated checkpoint: 1-3 hours; split oversized work at activation.

## Binding acceptance and safety
Read 00-overview.md/source-acceptance.txt, docs/MAP.md, touched module README/contracts, docs/SECURITY.md and relevant timing/rendering/lifecycle contracts before code. DRAFT: Lane A narrows Owns to exact audited files/symbols at activation. Reuse public interfaces/dependency directions, central security/project-state/media-access, operation/undo, jobs, Inspector and shared components/tokens. No new process/engine/security policy without scoped owner gate where required. G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-CAPTURE/G-TEXT/G-DOCS never inferred passed; retain existing implementation until approved.

Applicable verbatim source-acceptance lines bind; current milestone overrides historical numbers. Future-unscheduled stays unscheduled. Preserve all workspace content on switching and never interrupt recording/rendering; video-only never starts audio service; RT never waits on IPC/disk/locks/renderer. Shared logic pure/serializable, desktop-only capabilities explicit, headless shares same operation/permissions.

Sources unchanged, edits previewed and undoable. Actual derived output PLUS recipe/provenance/model-version/seed/licence retained; replay never assumes nondeterministic AI reproducible. Stable IDs/common rational timebase/shared I04 colour/TextSpec, no second clock/transform. Source metadata retained through copy/relink/export except explicit privacy stripping.

Protected content/derivatives/metadata/indexes/settings/calendars/backups/temp/journals encrypted in authorized profile lifecycle; no shared plaintext cache, identifying logs, other-profile access or global hash equality oracle. S1 keyed per-profile store; S2 actual output retained; S3 realistic large/hidden/decoy/incomplete-recording restore fixtures. Private Browsing no identifying persistence/automatic backup; no implicit upload. Tokens OS keyring, network/provider actions scoped consent; Linux basic_text/unavailable keyring refuses protected secrets. Existing RH-3 E2E storage policy, no web server/cloud processing/new crypto policy authorized.

PQ-2/EN-3 durable formatVersion/writer version, atomic verify/swap, encrypted backup before migration, preserve unknown fields, newer read-only/refusal never writes; pre-migration backup >=30 days. Opaque plugin state verbatim. Restore copy with actual restore test, never remove required recovery fallback.

UX guidelines/components/tokens/command registry, same gestures/undo names, keyboard/screen-reader/focus/contrast/reduced motion; variant needs reason/consistency QA. Quick/Standard/Pro never hides data or changes content. Windows/menus/popovers/tooltips/toasts use visible workArea/re-fit display changes, never taskbar/Dock/panel obscured; fullscreen explicit only.

EACH visible slice ships current docs/help page (purpose/steps/shortcuts/limits/troubleshooting), COVERAGE entry, actual inspected harness screenshots and tutorial for each newly possible journey stage (HD-1/2); later help task does not postpone feature help. PQ-3 catalogue/ICU plurals/locale formatting/logical CSS/pseudo-locale; PQ-5 Windows/macOS/Linux compile/test, honest tested/unverified gaps. Fixtures licence-clean; no fake controls/results.

Proprietary-safe dependency policy: no GPL/AGPL product linking/bundling without review+owner agreement; LGPL dynamically linked/user-replaceable with obligations; verify SDK/model/font/preset licences and record docs/DEPENDENCIES.md/notices/SBOM. Blocked feature DEFERRED never removed: retain interface and add planning/roadmap/DEFERRED-FEATURES.md reason/unblock/owner-decision row/report; no purchase/account/signing. Codec/encoder/FFmpeg changes update CODEC-LICENSING/notices; no export-default licensing change without owner.

RH-2 extension/OFX: Windows restricted token/low integrity or AppContainer where compatible, Job Object resource/child limits/no inherited handles; macOS sandbox/hardened runtime; Linux namespaces/seccomp where available. Broker only granted plugin/preset/sample folders, no profiles/keys/project folders. Network off/revocable per-plugin prompt. Sandboxed default/Trusted warned explicit elevation/Blocked; crash/policy quarantine, honest compatibility matrix. Protected policy may require Sandboxed/built-in only, never silent elevation on unsupported platform.

## Numbered checkpoints (1-3 hours each)
1. Audit current feature contracts/implementation/tests and latest journey/benchmark gaps. Done when every applicable source requirement maps to missing behavior or verified evidence, exact bounded files/dependencies/fixture tolerances/rollback documented; never redo verified work.
2. Implement smallest compatible missing slice. Done when task-specific acceptance above passes with real evidence; split oversized work into full-header dependency-ordered follow-ups before REVIEW/QA without dropping criteria. Owner gate blocks only dependent line.
3. Verify/document/commit. Done when targeted tests and npm run typecheck pass with quoted actual output; full npm test and npm run build before last task commit, native tests if native/audio touched; real required harness screenshots inspected/help/tutorial/HANDOFF/CHECKLIST/traceability updated; npm run docs:map and docs:map:check after source/contract change. New test files in Owns are TO CREATE, not existing pass evidence.

Hardware/app/native/GPU via planning/hw.ps1, isolated MONTAGE_USER_DATA/MM_DATA under TEMP, no Stable checkout/data. Approved npm scripts or node --import ./test/ts-hooks.mjs --test test/<specific>.test.ts; verify current package commands first. Never quarantine security/integrity/encryption/key/locking/protected/recovery/recording/parity tests. Log failing-then-passing tests in docs/FLAKY.md; cannot run means partial/untested.

Commit rule: validated checkpoint on develop with subject "<release> <area>: <Id> ... (<Agent>)", STATE before commit/stopping, report Agent/commits/real outputs/screenshots/findings/deviations. Originals prefer one feature commit where feasible, agent suffix mandatory; historical prep references route to activated current prep. Stable/master/tags/main checkout untouched; runner alone releases.

## Preservation: original task, verbatim
Full original incorporated across linked slices. Historical release/prep references route to current milestone/prep. Original full npm test TWICE retained, stronger than default.

# Task

Status: queued
Model: sonnet
Id: P4-archive-project

## Goal: Archive / collect project (owner request 2026-11-03 16:17, for 1.6.38)
Collect a project: copy all used media (optionally trimmed to used ranges with handles) and the project into one folder or zip, relinked to the copies; protected media stays protected (encrypted archive or refusal with a clear message); size estimate first.

- Commit: `Projects: archive and collect media`.
- Release note goes into planning/queue/1210-9jy-prep-1.6.38.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.
