# Task (DRAFT - activation refresh required)

Status: draft
Id: conform-apply
Release: 1.8.2
Lane: A
Model: sonnet
Size: small
Owns: src/main/ingest/conform.ts, src/renderer/src/components/ingest/, test/conform.test.ts, docs/help/video/conform.md, docs/help/COVERAGE.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted commands below; full npm test and npm run build before last checkpoint; native checks if touched
Depends: conform-match
Output: validated commit SHA(s), actual checks and task report

## Scope and goal
PF2-3; J4 finish/deliver

Preview and apply selected relinks atomically through existing undo/project-save contracts; backup and rollback on failure. Keep source timecode, rational frame rates, speed ramps/reverse/freeze, effects, colour and all editorial decisions, nested/multicam references. Mismatch report; originals and prior proxy work retained. Works with OTIO/FCPXML/EDL and AAF only when licensed/available; retain extreme-resolution source descriptors without adding future engine or promising 32K rendering.

## Numbered checkpoints (bounded 1-3h each)
1. Re-audit current implementation, module contracts, latest journey/benchmark gaps and prerequisite evidence for this slice; replace provisional ownership with exact existing/new paths. Done when requirements, existing symbols/tests, missing behavior and gate dependencies are written and no already verified work is repeated.
2. Complete only this bounded slice using current systems; if it exceeds 3h split before review/QA, preserve every criterion and keep unfinished controls hidden. Done when: Save-close-reopen, undo/redo, injected failure and restore tests keep semantic edit hashes; actual original-media export frame/audio comparison passes; harness screenshot of proposed conform and mismatch report; unsupported resolutions refused honestly.
3. Validate, document and commit. Done when actual targeted/typecheck and required full test/build output is recorded; relevant native/hardware checks, inspected harness screenshots/help/tutorials and source map checks are complete; report states tested vs untested, licence/gate status, rollback and any follow-up without fabricated passes.

## Binding execution acceptance
DRAFT ONLY: activation by Lane A must refresh current code, exact Owns and predecessor IDs; no task is currently queued. Read CURRENT-RULES, docs/MAP.md, touched module README/contracts, SECURITY, UX and timing/project/media-access contracts first. Full applicable original requirements in source-acceptance.txt are acceptance; milestone names override historical numbering.
Preserve all source media and unknown project fields; reuse import/library/proxy/jobs/command/undo/clock/colour systems. One project across workspaces: switching preserves all content, plugin state, recording and jobs; video-only never starts audio service. No protected plaintext on disk/shared caches, cross-profile keys/metadata/equality leaks or automatic upload; lock and profile changes revoke pending work. RT never waits on IPC/disk/locks/renderer. External paths/documents are untrusted: caps, allowlists and no implicit remote fetch.
Persist changes via versioned atomic save, backup, newer-format refusal and tested recovery. Retain actual derived outputs plus recipes (source IDs/hashes, operation/version/parameters/seed/licence where applicable). No new process/engine/store/security policy or production adoption without recorded applicable G-DATA/G-MIGRATE/G-MEDIA/G-GPU approval; G-CAPTURE/G-TEXT/G-DOCS remain intact. Unapproved migration never blocks independent existing-engine work.
Licences: verify exact library/version and official terms at execution; proprietary-safe distribution, no GPL/AGPL without review plus owner agreement, LGPL only dynamically linked/user replaceable with required terms. Record DEPENDENCIES/notices. Unshippable feature stays as an interface and DEFERRED-FEATURES entry (reason/unblock/owner decision), never silently deleted or presented as working. No purchases, accounts, installs of reference software or legal conclusions. Codec/encoder/FFmpeg changes update CODEC-LICENSING and notices; defaults unchanged without owner decision.
All user-visible changes ship current offline docs/help page, COVERAGE entry, truthful limits/shortcuts/troubleshooting and inspected real app-harness screenshots. Newly possible journey stages ship tutorials with fixtures. Reuse shared components/tokens/command registry and UX guidelines; variants need written reason/QA; accessible keyboard/list alternatives, focus/reduced motion, i18n and logical CSS. Quick/Standard/Pro preserve data and meaning. No mock UI presented as complete.
Windows/macOS/Linux acceptance applies; label tested/unverified by target, preserve keyring refusal rules, gate each artifact. Use isolated TEMP data only, never stable data/main checkout. Hardware/app checks via planning/hw.ps1 (including native checks); quote actual outputs. Never quarantine/weaken encryption, integrity, recovery, recording or preview/export parity tests. Track fail-then-pass in FLAKY.
Commit rule: one focused validated checkpoint per commit on develop, subject "<release> <area>: <Id> ... (<Agent>)"; update STATE before each commit and before stop, report Agent/test output/screenshots/findings/risks. Full npm test and npm run build once before final task checkpoint; typecheck and relevant tests during work, native tests where touched. Regenerate/check docs:map after source/contract changes. Runner alone publishes; never touch master/tags/main checkout or automation.

