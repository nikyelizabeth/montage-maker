# Task (DRAFT - activation audit required)

Status: draft
Id: STAB-recovery
Release: 1.7.4 (Stabilization; resolve pending renumbering at activation)
Lane: A
Model: sonnet
Size: medium
Owns: test/drill and native recording tests, scripts/drill, planning/app/checks, docs/DOWNGRADE.md, docs/FLAKY.md
Must-not-touch: stable checkout/data, runner/release/lock scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; relevant existing test files selected in checkpoint 1; full npm test and npm run build before last checkpoint; native checks if touched
Depends: STAB-evidence-triage
Agent: unassigned
Output: validated checkpoint SHA(s), report and actual command evidence

## Goal
RH-1/DR/T03: rolling and pre-migration restore, repeat migration and reopen all used workspaces. Fixed seeds plus long randomized kill/power-loss simulation during save/autosave/migration/record/render/backup rotation; later sync only if shipped.

## Numbered checkpoints (each bounded to 1-3 hours)
1. Audit current implementation and contracts, latest QA/feedback/benchmark/journey evidence and source requirement lines. Done when exact missing symbols/files, fixture/test commands and rollback criteria are recorded; already verified work is credited. Split a larger implementation before starting it, preserving all acceptance and dependencies.
2. Complete only this task's existing-architecture slice (gate tasks execute their review/checks instead). Done when: Hash-compare realistic normal/protected/hidden/decoy/large/incomplete-recording fixtures, encrypted Libraries/media/packages/plugin state and prior-version rollback. Newer formats unchanged/refused safely; pre-migration copies retained >=30 days; previous-copy export only where safe; last-known-good pin/previous release available. No loss beyond documented autosave window; corruption/missing assets detected; no safety quarantine or plaintext scan exclusion.
3. Verify and document. Done when relevant checks plus final full tests/build have actual quoted output, applicable native/harness/platform evidence and screenshots are inspected, docs/help/tutorial/traceability updated, map checked where applicable, and each validated checkpoint committed. Inability to run evidence means partial/blocked, never done by inference.

## Binding acceptance
Read 00-overview.md, source-acceptance.txt, docs/MAP.md and every touched module README/contract before changes; narrow Owns to exact audited files. Existing security/project-state/media-access contracts remain central. Sources are never modified; actual derived outputs retained. S1 per-profile keyed storage/no equality oracle, S2 actual nondeterministic outputs, S3 realistic restore fixtures apply. No protected plaintext disk/shared cache, cross-profile leakage, RT waits/IPC/disk/locks or video-only audio-service startup. Private Browsing/Private window wording. Validated AI operations need preview and one undo; consent/licences and no cloud upload/fallback by surprise. Persisted formats use formatVersion, unknown-field preservation, atomic backup migration and safe newer-version refusal.
No new engine/process/security policy or production adoption without recorded applicable owner G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-CAPTURE/G-TEXT/G-DOCS approval; keep existing implementation and continue independent work. Licence-sensitive FFmpeg/JUCE/plugins/Link/stretch/AI weights/fonts/reference fixtures: inventory docs/DEPENDENCIES.md, no GPL/AGPL product bundle without review + owner agreement; LGPL only dynamically linked/replaceable with notices. Blocked feature stays interfaced and DEFERRED with reason/unblock/owner decision in DEFERRED-FEATURES.md and report. No purchases or legal conclusions. Codec changes also update CODEC-LICENSING and notices; defaults unchanged absent owner choice.
UI reuses shared tokens/components and ux-guidelines; variant requires written reason, consistency QA, i18n/logical CSS, accessible keyboard/list alternatives. Each changed visible feature needs current help/COVERAGE and inspected real harness screenshots; newly possible journey stage gets truthful tutorial. All three platforms require explicit tested/unverified evidence; no invented passes. Never quarantine security/integrity/encryption/recovery/recording/parity tests.
Commit rule: validated checkpoints on develop, subject "<release> <area>: <Id> ... (<Agent>)"; update STATE before each commit/stopping. Quote actual output and screenshots in report with Agent/Result, journey status first. Full npm test/build before last implementation commit; native work also full native checks. Hardware/app checks use planning/hw.ps1. Regenerate/check docs:map after source/contracts change. Runner alone publishes.
