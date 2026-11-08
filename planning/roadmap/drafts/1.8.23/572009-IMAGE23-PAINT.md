# Task (DRAFT - activation refresh required)

Status: draft
Id: IMAGE23-PAINT
Release: 1.8.23
Lane: A
Model: sonnet
Size: small
Owns: src/shared/vor/, src/shared/documents/, src/main/jobs.ts, src/main/render.ts, src/renderer/src/components/, test/, docs/help/video/
Must-not-touch: stable checkout/data; runner/lock/release scripts; unrelated modules; unactivated queues; native/ except separately authorized prerequisite
Tests: npm run typecheck; targeted affected tests identified at checkpoint 1; npm test and npm run build before final checkpoint; native checks if affected
Depends: IMAGE23-EDIT, IMAGE23-RESOLVE
Agent: assigned by runner at activation
Output: validated commit SHA(s), report with actual evidence

## Goal
Paint on frames with explicit hold and range. 

## Numbered checkpoints (bound each to 1-3h at activation)
1. Reuse finished brush/retouch operations and AI Enhance where already licensed; represent paint as reversible RGBA layers with explicit single-frame/hold/range scope and common rational timebase. Offline cached rendering feeds preview and FFmpeg export without GPU adoption. Done when the bounded changed symbols, acceptance fixtures, dependencies and existing test commands are recorded against current code; do not redo verified work.
2. Tests cover range endpoints, variable frame timestamps, undo, cancellation/restart and source edits; exported frames inside/outside range match references and alpha/colour tolerance. Still masks are not video masks: automatic tracking/optical-flow propagation stays partial until separately verified, never implied by hold. Protected backend refuses work if encrypted-only processing is unavailable. Done when evidence proves these outcomes and failures preserve prior usable content; missing evidence is explicitly partial/blocked. If scope exceeds a bounded checkpoint, split before REVIEW/QA preserving all acceptance.
3. Verify and finish. Done when relevant tests/typecheck (and final full tests/build for implementation) have actual quoted output, visible changes have help/tutorial/harness screenshots, source/contract changes regenerate/check docs:map, and STATE/report plus validated commit are complete. Planning/evidence-only tasks do not claim app passes.

## Binding acceptance for every checkpoint
Read 00-overview.md, source-acceptance.txt (all applicable source lines are acceptance), docs/MAP.md and touched module README/contracts before changes. At activation narrow provisional Owns to exact files; no unrelated refactor or studio bypass of central security, project-state or media-access.
Reuse VDM/document links, VOR, render plan, shared colour/effects/compositing, crop editor, AI Enhance/model manager, jobs, Library, keyring/crypto and Send-to; definitions shared, executors specialized. Pure shared logic has no Electron/Node imports; services behind typed versioned interfaces. No new process/engine/store replacement or production adoption without explicit scoped G-DATA/G-MIGRATE/G-MEDIA/G-GPU (and G-TEXT/G-DOCS/G-CAPTURE where relevant) owner approval. Keep existing implementation active and independent compatible work moving.
IS-4/IG-9 are planned acceptance, not proof. Originals immutable; actual results AND recipes retained, including source hashes/revisions, op/model/weights/executor versions, parameters, seed when real, licences, timebase/colour. Compare/Revert/Relink/Freeze/Unfreeze/Recreate use one operation and current retention contracts. No cleanup of sole outputs, undo pins or recovery data; source/model changes mark stale, never silently rerender nondeterministic outputs.
No cross-profile live links or protected equality oracle; shared presets explicitly copied. Protected catalogs, masks, previews, derivatives, caches, provenance, packages, temps and backups remain encrypted per profile; unsupported backend fails closed. On lock/decoy/profile switch cancel or revoke access, reject late publication and clear sensitive display/memory under current policy. Private Browsing writes no identifying history/backups. Video-only never starts audio service; audio callback never waits on I/O/IPC/locks.
PQ-2 formatVersion/app writer version, bounded parsing, unknown-field preservation, newer-version refusal, atomic verified saves with encrypted backups and restore/rollback tests. Workspace switches never discard any content, plugin state, recording or export. S1 per-profile keyed isolation, S2 durable nondeterministic outputs, S3 realistic protected/hidden/decoy/large kill/restore fixtures.
Use shared design-system components/tokens and registries (Ctrl K search); inventory every new feature, preserve shortcuts/data across Quick/Standard/Pro. Themes/all control states/high contrast/reduced motion, keyboard/screen-reader alternatives, responsive sizes and 100/125/150/200% scales; taskbar-safe workArea for all windows/popovers, re-fit on display changes. Any studio variant needs written reason + consistency QA.
Each visible feature ships current docs/help page + COVERAGE + real inspected app-harness screenshots; newly possible journey stage ships truthful tutorial. J1 artwork/promo, J2 graphics->Video/Live and J5 image design->motion are targets; report stages passing/possible/total first, never claim a newly passing stage from unit tests.
Windows/macOS/Linux acceptance is required or explicitly untested with artifact restriction; no untested platform/format/PSD/tracking claims. CPU/offline fallback for core work, measured hardware tiers, bounded tile/ROI/halo and resource admission; optional AI below RT audio/live/interaction. Still masks != video masks; hold/range is explicit, temporal tracking/propagation partial until verified.
Proprietary-safe third-party code AND weights/assets: official dated licence/redistribution/output-use review, docs/DEPENDENCIES and notices; no GPL/AGPL without owner-approved agreement, LGPL dynamically linked/user-replaceable only. No purchase/sign/account/install; unsupported licence keeps interface + DEFERRED-FEATURES row (feature/reason/unblock/owner). Codec changes update CODEC-LICENSING + notices; never change defaults/build for licensing without owner. No new cloud path; RH-2 for any extension/browser source seam; RH-3 per-job consent if separately authorized, never claim server-decryptable processing E2E.
I04 uses E03/E06 shared transforms; T03 journeys/update-format rollback/soaks. MT debt/flags/flaky ratchet applies; never quarantine encryption/integrity/recovery/recording/parity tests. Relevant targeted tests + typecheck each checkpoint, full npm test/build once before final task commit; native when affected. Hardware/app via powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 (check/test-native/test-rt/soak-rt as applicable), isolated TEMP MONTAGE_USER_DATA/MM_DATA only.
Commit rule: validated checkpoints on develop (activated Lane A task), subject ends (<Agent>); update STATE before every commit and stopping, quote actual output/counts/failures and screenshots in report, Agent name and SHA(s), update HANDOFF/CHECKLIST for stage completion. Runner handles release; no manual push/tag/publication.

