# Task (DRAFT - activation audit required)

Status: draft
Id: L-help-demo
Release: 1.8.11
Lane: A
Model: haiku
Size: small
Owns: docs/help/; docs/journeys/; i18n catalogues; current demo/onboarding fixtures; test/ help/demo checks
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; queues outside activated task
Tests: npm run typecheck; help coverage/link/demo tests; pseudo-locale check; applicable journey harness; full npm test/build before final task checkpoint
Depends: L-export-presets; L-rtl-studios; L-maintenance
Agent: assigned by runner at activation
Output: validated commit SHA(s), actual evidence and planning/reports/<Id>.md

## Goal
PQ-3/PQ-4/PQ-7: finish changed-string extraction, ICU plurals/placeholders and locale number/date/duration/file-size formats; no-new-hardcoded-string check. Ship offline F1/context/search help, coverage, welcome/what-is-new and licence-clean multilingual demo opened as copy. Tutorials extend J4 titles/captions/delivery, J2/J7 captions, J3 voice delivery without claiming future publishing/QC.

## Numbered checkpoints (1-3 hours per bounded checkpoint)
1. Audit this slice against current source/contracts/source acceptance. Done when exact symbols, predecessor report SHAs, existing test commands, missing behavior, journey stage and fixture expectations are recorded; verified work is not repeated. If more than 3 hours remains, split before review/QA preserving all acceptance.
2. Implement or execute only the missing slice. Done when: Novice fixture journey creates language, edits text/captions/mix, reviews stale edit, exports and reopens; help/search works offline in protected profile; real screenshots/current limits documented. Every newly possible stage has tutorial. No purchased translation/assets.
3. Verify, document and commit. Done when named checks have actual recorded output, affected failure/recovery cases pass, applicable real harness screenshots/help/tutorials and all-platform status are recorded, map is current, STATE updated and validated checkpoint committed. Missing dependency/hardware/licence is explicitly waiting/partial, never mocked.

## Binding shared acceptance
Read 00-overview.md and source-acceptance.txt: all applicable original source lines are acceptance. Audit docs/MAP.md and each touched module README; replace provisional Owns with exact audited files. Reuse variations, operation/undo, project-state, TextSpec, media-access, jobs, presets, design tokens and i18n. Core stays pure; main revalidates authorization; renderer uses guarded bridge.
Preserve original/unknown data, actual nondeterministic output plus recipe (source hashes, operation/model versions, parameters, seed, licence). No protected plaintext disk/shared cache, cross-profile metadata, automatic uploads or Private Browsing backups. Locked/hidden/decoy boundaries remain enforced. UI wording: Private Browsing / Private window. Video-only never starts audio service; RT never waits on disk/IPC/locks. Studio/locale switching never changes content or interrupts recording/export.
I01 extends current variation/conflict interfaces; production adoption/conversion requires recorded G-DATA/G-MIGRATE approval as applicable. Without it keep current store and continue compatible work. I04 reuses earlier E03/E06 colour/text transforms; no engine replacement without affected text/colour/media/GPU gates. T03 cross-studio/reopen/rollback integration applies.
Proprietary-safe licensing: no GPL/AGPL product addition without review AND owner agreement; LGPL only dynamic/user-replaceable with obligations. Record dependencies/models/media licences in DEPENDENCIES/notices. No purchases/signing agreements/accounts. Licence-blocked features stay DEFERRED with interface and DEFERRED-FEATURES entry (reason/unblock/owner decision), never silently removed. Codec/encoder/FFmpeg changes update CODEC-LICENSING/notices; no export-default change.
UI follows ux-guidelines/shared components; written reason for variant. Quick/Standard/Pro never hide saved data/change content. Every changed feature ships current docs/help (use/shortcuts/limits/troubleshooting), COVERAGE and real harness screenshots; newly possible journey stage ships fixture tutorial. English-source i18n/plurals/placeholders, logical CSS and pseudo-locale/bidi tests; no purchased translations.
Acceptance covers Windows/macOS/Linux with tested/unverified distinguished. App/native/GPU runs through planning/hw.ps1 (mandatory Lane B) with isolated TEMP MONTAGE_USER_DATA/MM_DATA. Never touch stable checkout/data. Never quarantine safety/encryption/integrity/recovery/recording/parity tests.
Commit rule: targeted tests and typecheck per checkpoint; full npm test and npm run build once before LAST task commit, native checks if affected. Quote actual output. Regenerate/check docs map after source/contracts change. Update STATE before each commit/stop. Commit on develop (lane-b only for activated Lane B scope) with "<release> <area>: <Id> ... (<Agent>)", one validated checkpoint per commit. Report journey status first, Agent, outputs/screenshots/risks/follow-ups/SHA(s). No manual push/tag/publish; runner releases.