# Task (DRAFT - Lane A refresh required)

Status: draft
Id: R-release-1.7.0
Release: 1.7.0
Kind: release
Version: 1.7.0
Lane: A
Model: sonnet
Size: medium
Owns: planning/reports/R-release-1.7.0.md; lane log/status only
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; unapproved gates or security policies
Tests: actual gate-specific commands and evidence below; typecheck and relevant tests for fixes
Depends: prep-1.7.0; latest QA-1.7.0 Result: done; no unresolved critical/high
Agent: assigned at activation
Output: candidate SHA(s), verbatim test counts/failures, artifacts and journey-first Agent report

## Goal
Runner-only release task. Never publish/push/tag by hand or skip script gates.

## Numbered checkpoints
1. Establish candidate and prerequisite evidence. Done when exact SHA/range, all task reports, gate records, per-platform artifacts and source/inventory traceability are recorded; missing dependent scope remains unavailable.
2. Execute gate. Done when: Runner executes release-auto.ps1 -Version 1.7.0 only with valid candidate QA and all platform gates. Agent copies planning/release-result.md into task report and records exact SHA/artifact results/known untested hardware. Script failure remains partial/blocked; no manual publish fallback.
3. Record verdict. Done when actual outputs and reviewed screenshots/artifacts, accepted findings and deferred hardware gaps are in the Agent report, STATE/log updated and validated fixes committed under the commit rule. Result done only when all applicable blocking criteria pass; otherwise queue bounded fixes before the next gate and repeat affected checks.

## Binding shared acceptance
Read 00-overview.md, the named full sources in source-acceptance.txt / source-acceptance.json and relevant exact inventory rows in inventory-acceptance.csv. Every applicable requirement is acceptance; milestone names override stale numbers. Audit current docs/MAP.md and touched module README/contracts first; narrow Owns and test filenames to actual symbols before activation. Existing checked work is not repeated. This is a DRAFT, not approval to build new architecture.
One project, many workspaces: switch never alters content, interrupts recording, corrupts plugins or starts DAW for video-only. Shared timebase, layout, VOR live-safe operations, colour/I04, TextSpec, Inspector, jobs, mixer and document links; no parallel engine/store/undo/security owner. Main brokers scoped capabilities; product model remains pure shared TS. Live encode/network cannot wait on DAW: bounded lock-free drop-on-full tap only. New processes register PQ-1, logs redact content/keys/names.
Protected media/derivatives/journals/caches/backups never plaintext on disk or shared across profiles. S1 keyed profile domains/no equality oracle; S2 retain actual derived output plus recipe; S3 realistic protected/hidden/decoy/large/incomplete-recording kill/restore fixtures. Permission, lock and Stop safety fail closed. Private Browsing creates no identifying history/backups. Linux basic_text/insecure key storage refuses protected credentials/features; never weaken central contracts. Browser sources denied in protected profiles under current policy; no automatic exceptions or cloud uploads.
New formats use PQ-2 versioning, unknown-field preservation, atomic verified save/pre-migration backup, newer-format refusal, copy-safe restore. G-CAPTURE and recorded scope required for I06 adoption; applicable G-DATA/G-MIGRATE/G-MEDIA/G-GPU and new-process/engine owner gates remain authoritative. No approval inferred from an experiment, roadmap or flag; keep existing working paths and continue independent work. No libobs/GPL/AGPL in product without owner licensing review; dynamically replaceable LGPL only; dependencies/models/media licences recorded. No codec/build/default switch without authority; CL-5 licensing/notices updated if changed. No purchases, installs, accounts, licence conclusions or production migration.
New UI reuses UX-1/2 components/tokens, shared gestures/commands/undo; studio variant needs written reason and consistency QA. Quick/Standard/Pro never hides data or changes content. Changed feature ships actual-behavior docs/help page/COVERAGE and real app-harness screenshots; newly possible stage ships truthful tutorial. All strings through i18n, logical CSS, keyboard/accessibility alternatives. Windows/macOS/Linux acceptance or explicit tested/untested platform gaps; no unmeasured device support claims.
During implementation run npm run typecheck and existing relevant tests (node --import ./test/ts-hooks.mjs --test test/<audited-file>.test.ts); native/RT/app/GPU checks via powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 <supported-command>. Isolated MONTAGE_USER_DATA/MM_DATA under TEMP only. Full npm test and npm run build once before final task commit, plus native tests when affected; never quarantine safety/parity/security tests. Regenerate/check docs:map after source/contracts change. Record actual command output, hardware/platform/version and screenshots; cannot run is partial/untested, never fabricated pass.
Commit rule: after relevant tests pass, commit finished validated checkpoints on develop in git-log style `1.7.0 live: <Id> <what> (<Agent>)`; update STATE before each commit and stopping. Update stage HANDOFF/CHECKLIST when applicable, Agent report/log with actual outputs and accepted findings/deferred risks. Runner alone releases; never manually publish/push/tag. This Lane B draft author changes no tracked/product files and creates no commit for ignored planning artifacts.
