# Task (DRAFT - Lane A refresh required)

Status: draft
Id: LIVE70-journey-integration
Release: 1.7.0
Lane: A
Model: sonnet
Size: small
Owns: Live journey/app-check fixtures; docs/journeys/; docs/HEALTH.md; docs/DOWNGRADE.md; docs/benchmarks/ restore evidence; feature-specific help/coverage and harness evidence; stage HANDOFF/CHECKLIST/report
Must-not-touch: stable checkout/data; runner and release scripts; unrelated modules; queues outside activated task; central safety policy
Tests: npm run typecheck; targeted existing tests selected at checkpoint 1 plus concrete checks below; npm test and npm run build before final task commit; native/RT checks if affected
Depends: LIVE70-debt-flags; LIVE70-demo-tutorials; LIVE70-virtual-camera-safety
Agent: assigned at activation
Output: validated checkpoint SHA(s), actual output, evidence and report

## Goal / source acceptance (T03 RH-1 S1 S2 S3)
Run real J2 record-screen/camera/mic to Library/reopen/Video and J7 lesson-script/teleprompter/rehearsal recording. Restore multi-workspace projects from rolling/pre-migration backups and compare hashes across all used studios; old/new format refusal and update rollback.

Journey: J2 screen/camera recording and later Live preparation; J7 recorded lesson/local class rehearsal. This task supports those stages; actual network stream/class remains 1.7.1, not completed here.

## Numbered checkpoints (each bounded to 1-3 hours)
1. Audit and pin exact scope. Done when current implementation, named contracts, source requirement lines, prerequisite QA/owner-gate evidence and exact tests/files are recorded; remove already verified work and split any >3h missing slice before coding without dropping criteria.
2. Deliver the bounded slice. Done when: npm run journeys preserves every previously passing possible stage and passes newly possible local stages. Fixed-seed crash/save/autosave/record/backup/rotation/restore drills include large/protected/hidden/decoy/incomplete fixtures; previous release remains available, pre-migration copy retained >=30 days. No network-stream stage claimed.
3. Verify/document/commit. Done when targeted tests/typecheck and final full test/build output are quoted, affected safety/native/platform checks run, real harness evidence inspected where UI is changed, feature help/COVERAGE/tutorial obligations met, map checked after source/contract changes and validated checkpoint committed. Missing hardware/platform support stays explicitly untested, never makes a safety failure pass.

## Binding shared acceptance
Read 00-overview.md, the named full sources in source-acceptance.txt / source-acceptance.json and relevant exact inventory rows in inventory-acceptance.csv. Every applicable requirement is acceptance; milestone names override stale numbers. Audit current docs/MAP.md and touched module README/contracts first; narrow Owns and test filenames to actual symbols before activation. Existing checked work is not repeated. This is a DRAFT, not approval to build new architecture.
One project, many workspaces: switch never alters content, interrupts recording, corrupts plugins or starts DAW for video-only. Shared timebase, layout, VOR live-safe operations, colour/I04, TextSpec, Inspector, jobs, mixer and document links; no parallel engine/store/undo/security owner. Main brokers scoped capabilities; product model remains pure shared TS. Live encode/network cannot wait on DAW: bounded lock-free drop-on-full tap only. New processes register PQ-1, logs redact content/keys/names.
Protected media/derivatives/journals/caches/backups never plaintext on disk or shared across profiles. S1 keyed profile domains/no equality oracle; S2 retain actual derived output plus recipe; S3 realistic protected/hidden/decoy/large/incomplete-recording kill/restore fixtures. Permission, lock and Stop safety fail closed. Private Browsing creates no identifying history/backups. Linux basic_text/insecure key storage refuses protected credentials/features; never weaken central contracts. Browser sources denied in protected profiles under current policy; no automatic exceptions or cloud uploads.
New formats use PQ-2 versioning, unknown-field preservation, atomic verified save/pre-migration backup, newer-format refusal, copy-safe restore. G-CAPTURE and recorded scope required for I06 adoption; applicable G-DATA/G-MIGRATE/G-MEDIA/G-GPU and new-process/engine owner gates remain authoritative. No approval inferred from an experiment, roadmap or flag; keep existing working paths and continue independent work. No libobs/GPL/AGPL in product without owner licensing review; dynamically replaceable LGPL only; dependencies/models/media licences recorded. No codec/build/default switch without authority; CL-5 licensing/notices updated if changed. No purchases, installs, accounts, licence conclusions or production migration.
New UI reuses UX-1/2 components/tokens, shared gestures/commands/undo; studio variant needs written reason and consistency QA. Quick/Standard/Pro never hides data or changes content. Changed feature ships actual-behavior docs/help page/COVERAGE and real app-harness screenshots; newly possible stage ships truthful tutorial. All strings through i18n, logical CSS, keyboard/accessibility alternatives. Windows/macOS/Linux acceptance or explicit tested/untested platform gaps; no unmeasured device support claims.
During implementation run npm run typecheck and existing relevant tests (node --import ./test/ts-hooks.mjs --test test/<audited-file>.test.ts); native/RT/app/GPU checks via powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 <supported-command>. Isolated MONTAGE_USER_DATA/MM_DATA under TEMP only. Full npm test and npm run build once before final task commit, plus native tests when affected; never quarantine safety/parity/security tests. Regenerate/check docs:map after source/contracts change. Record actual command output, hardware/platform/version and screenshots; cannot run is partial/untested, never fabricated pass.
Commit rule: after relevant tests pass, commit finished validated checkpoints on develop in git-log style `1.7.0 live: <Id> <what> (<Agent>)`; update STATE before each commit and stopping. Update stage HANDOFF/CHECKLIST when applicable, Agent report/log with actual outputs and accepted findings/deferred risks. Runner alone releases; never manually publish/push/tag. This Lane B draft author changes no tracked/product files and creates no commit for ignored planning artifacts.
