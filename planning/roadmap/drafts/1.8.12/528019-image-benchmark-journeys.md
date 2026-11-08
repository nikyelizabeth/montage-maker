# Task (DRAFT - Lane A refresh required)

Status: draft
Id: 528019-image-benchmark-journeys
Release: 1.8.12
Lane: A
Model: sonnet
Size: medium
Owns: docs/benchmarks/real-world/image-1.8.12.md and .json; existing benchmark/journey tooling; docs/journeys; fixture manifest
Must-not-touch: Stable checkout/data; runner/locks/release scripts; unrelated modules; queues except runner activation; unapproved engine/data migration
Tests: npm run typecheck; targeted tests named at activation; npm test and npm run build before final checkpoint; native checks if affected; actual hardware/harness checks via planning/hw.ps1
Depends: 528008;528009;528012;528014;528015;528016;528017;528018
Output: validated commit SHA(s), actual test output and task report

## Goal and bounded acceptance
Journey stage: J5.3-5; J1 artwork; J2 thumbnail/graphics.

Rerun QB Image I1-I6 using fixed hashed licence-free fixtures and previous same-studio baseline, 100 MP/200+ layers plus depth/animation cases. Done when completion/time/workarounds/latency/RAM/CPU/VRAM/open/save/export/parity metrics name hardware/settings/versions; unavailable low/mid/high hardware is labelled. Affinity/Krita/GIMP references only if available and terms permit; no install/account/purchase; missing reference means partial comparison. T03 save/close/reopen/output hashes cover cross-studio placement/update/rollback. New possible stages pass and prior passing stages never regress; no invented scores.

## Numbered checkpoints
1. Audit contracts and fixture baseline. Done when exact symbols, runnable test commands, source requirement mapping, prior verified evidence and prerequisite gate decisions are recorded; narrow Owns before code and never redo verified work.
2. Complete this bounded slice. Done when every concrete criterion in Goal and bounded acceptance above passes its specified numerical/golden/harness/evidence check; incomplete controls stay hidden and truthfully reported. REVIEW/QA/prep/release means gate work, not feature expansion.
3. Verify and checkpoint. Done when actual relevant output is quoted, current help/tutorial and real screenshots inspected where behavior changes, docs:map regenerated/checked after source/contract change, acceptance traceability/deferred risks current and validated work committed under the commit rule. Failed required check = partial/blocked, never done.

## Binding acceptance and execution rules
Read docs/MAP.md, touched module README/contracts, security, project-state/media-access, TextSpec, timebase/rendering, concept-model/derived-assets and ux-guidelines before code. Candidate Owns is narrowed to exact audited files at activation. Checkpoints <=1-3h; split oversized work before REVIEW/QA without losing acceptance. Every applicable source-acceptance.txt line is acceptance; current PLAN milestone overrides historical numbers, future/deferred items stay unscheduled.

Reuse one typed VOR definition per operation with colour/alpha/precision, temporal/cost/live flags, CPU/offline fallback and declared backend parity. Reuse render plan, crop, document/link model, shared colour policy, resource tiers, jobs/Library/keyring. Descriptive scaffolds are not executors. No new major engine/store/process or production migration without recorded applicable G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-TEXT/G-DOCS/G-CAPTURE decision; retain current implementation and progress independent work. I04 uses accepted E03/E06/shared transforms; T03 cross-studio update/rollback applies. New approved process registers PQ-1 diagnostics. No GPU requirement; checked dimensions/strides and RAM/VRAM/disk preflight, adaptive proxy/tile limits, cancel/retry/recovery. No automatic 16K/32K or true HDR preview claim.

ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK: switching preserves all content, independent layouts, synchronized timelines/transport, plugin state and active recording/export; utility views need no project. Reuse lifecycle contract; video-only never starts audio service. No RT IPC/disk/locks/allocation. Still masks are not tracked video masks. Frozen/offline placement is labelled; full live-link depth stays later.

Sources never overwritten. Ordinary previewed/undoable commands, stable ids and link modes/cycle/missing-link checks. Keep recipes (source ids/hashes, op/model/version/settings/seed/licence) AND actual derived outputs; nondeterministic output is not reconstructible by promise. Shared compare/revert/relink/freeze/recreate/stale invalidation and storage-dashboard ownership; cleanup never deletes sole source.

Protected documents/versions/comments/thumbnails/smart sources/catalogs/ratings/masks/caches/autosaves/backups/outputs remain encrypted per profile; no protected plaintext disk/shared cache. Lock/cancel/error and hidden/decoy/profile isolation tested, no identifying names/media/keys/tokens in logs. Private Browsing keeps no identifying backups. formatVersion/writer version, unknown-field preservation, atomic migration with original backup, newer-format refusal/read-only where safe, copy-based restore and downgrade policy apply. Never remove recovery fallback.

Licence-clean font/template/mockup/ICC/media/model/runtime/writer manifests recorded in docs/DEPENDENCIES.md and notices. No GPL/AGPL bundling in proprietary builds without review AND owner agreement; LGPL only dynamic/user-replaceable with terms. No purchase/account/reference-app installation. Licence-blocked feature remains DEFERRED with interface kept and planning/roadmap/DEFERRED-FEATURES.md entry: reason/unblocker/owner decision, reported explicitly. Cloud not introduced; chosen-provider explicit per-use protected consent required, never automatic upload/fallback. Local models optional integrity-checked downloads, licences and output labels; no unlicensed model. Codec/encoder/writer/FFmpeg changes update CODEC-LICENSING and notices under CL-5, no legal conclusions or unapproved default/build change.

UI uses shared components/tokens, docking/Inspector/command search/shortcuts/undo names; studio variant requires written reason + consistency QA. Quick/Standard/Pro never hide data/change content. i18n/logical CSS/pseudo-locale/RTL, keyboard/list alternatives, focus/screen-reader/reduced motion apply. Every visible change ships current docs/help page, COVERAGE and inspected real harness screenshots (never mocks); each newly possible journey stage has fixture tutorial.

Every feature acceptance covers Windows/macOS/Linux CI/tests/harness or explicitly labelled platform gap, never assumed pass. Linux basic_text refuses protected content/credentials; macOS unsigned-beta/manual-update rules retained until signing/evidence. No weakened security/integrity/encryption/key/locking/protected-media/recovery/recording/parity tests or quarantine.

Commit rule: only upon Lane A activation, validated checkpoint on develop, subject ends (<Agent>) e.g. (Codex). Update STATE before commit/stopping, report Agent/SHA/actual command counts/failures/screenshots/accepted findings/deferred risks. Typecheck + targeted tests while working; full npm test/build once before final task checkpoint, native if affected. Hardware via planning/hw.ps1. Runner alone publishes. This DRAFT is no implementation/release approval.
