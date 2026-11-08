# Task (DRAFT - activation required)

Status: draft
Id: R-release-1.8.6
Release: 1.8.6
Lane: A
Model: sonnet
Size: medium
Owns: activated release reports, bounded docs/QA/release metadata (narrow exact paths at activation)
Must-not-touch: stable checkout/data, runner scripts, unrelated modules, queues outside activated task
Tests: full typecheck/tests/build; audit:release; bench:budgets; health:check; journeys; applicable native/app/platform checks
Depends: prep-1.8.6
Output: real check evidence, report and validated commit SHA(s)
Kind: release
Version: 1.8.6

## Numbered checkpoints
1. Audit activated scope/dependencies. Done when previous release baseline, source coverage and all prerequisite done reports/commits are recorded, no draft counted as completed implementation.
2. Execute gate. Done when: Runner executes release-auto.ps1 only after done QA/prep. Never manually publish/push/tag. Copy planning/release-result.md to report; verify actual Windows/Linux/macOS artifacts/update metadata and honest support labels. Done only with actual runner evidence; no invented publication success or purchase/signing action.
3. Close with evidence. Done when commands/counts/verbatim failures and screenshots/artifact paths recorded, findings fixed or honestly deferred under gate policy, STATE/status updated and validated work committed. Never infer gate approval.

## Binding acceptance and execution
Read docs/MAP.md and touched module READMEs, security/project-state/media-access contracts and docs/spec/ux-guidelines.md before code; narrow draft Owns to exact files. Checkpoint work is 1-3h maximum; split before review if larger without losing acceptance. Full source-acceptance.txt requirements apply to current milestone; historical numbers never override it, explicitly future items stay unscheduled.

Reuse current dedicated hidden Chromium Live renderer, capture source/writer/guard, jobs, encrypted Library, preview shaders/layout maths, shared clock/TextSpec/colour/effects and non-blocking DAW tap. No encode/network/AI wait, IPC/disk/locks on DAW RT; drop-on-full. Lazy services; video-only never starts audio. Adaptive CPU/RAM/VRAM/disk/encoder budgets, CPU/offline fallback or honest unsupported notice. No real-time 32K or shared GPU-resource redesign.

No new engine/process/security policy or production migration here. Require scoped G-CAPTURE and applicable G-TEXT/G-DOCS/G-DATA/G-MIGRATE/G-MEDIA/G-GPU owner approval before adoption; keep current path and independent work when absent. I04 consumes completed E03/E06, T03 verifies integration. Main alone owns security. S1 per-profile keyed storage/no equality oracle; S2 actual output AND recipe retained; S3 protected/hidden/decoy/large/incomplete-recording kill/restore/rollback fixtures.

Protected sources/ISO/replay/transcripts/derivatives/backups never touch plaintext disk/shared cache. Locked/hidden/decoy isolation, explicit OS capture permission and immediate Stop/notice apply. Private Browsing writes no identifying history/backups. PQ-1 audited process diagnostics local/redacted, no automatic upload. PQ-2 formatVersion/app version, unknown-field preservation, newer-version refusal/read-only, backup then atomic migration, restore as copy; pre-migration backup retained at least 30 days encrypted. Workspace switches never lose data/plugin state or interrupt recording/export. Previewable/undoable operations; sources unchanged.

Windows/macOS/Linux builds/tests with named artifacts and honest gaps; synthetic/local tests separate from physical 2+ cameras/capture cards/mic sync/monitor/DPI/real endpoints/macro pads. Hardware untested unless actually run; unavailable hardware blocks if it conceals critical/high risk. Hardware/app checks via planning/hw.ps1 and isolated MONTAGE_USER_DATA under TEMP, never stable checkout/data. No quarantine/weakening of encryption, integrity, recovery, recording safety or preview/export parity tests.

UI reuses shared tokens/components/commands/Inspector, terminology/gestures/undo; studio variants require written reason and consistency QA. Quick/Standard/Pro never alter content or hide saved data. Keyboard/list alternatives, screen-reader/contrast/reduced-motion acceptance; strings i18n/logical CSS. Each visible feature ships current docs/help/live page (usage, shortcuts, limits, troubleshooting), COVERAGE and inspected real harness screenshot; new J2/J7 stage ships truthful tutorial. Help works offline/protected.

Licence-sensitive: audit exact noise-suppression/WebRTC/signalling/HID SDK/model weights/fonts/presets/media/codec terms, record docs/DEPENDENCIES.md. No libobs/GPL/AGPL bundle without review plus owner agreement; LGPL dynamically linked/user-replaceable only with obligations. No purchase/account/signing. If policy blocks feature, preserve interface, add DEFERRED-FEATURES entry with reason/unblock/owner decision and report it. Codec/encoder/FFmpeg changes update CODEC-LICENSING/notices; no default/build-policy switch without owner. RH-2 browser/extension boundaries remain; RH-3 protected E2E storage default, Authorized cloud processing per-job consent only, Standard cloud non-protected opt-in; no hosted implementation authorized.

Commit rule: after relevant tests pass commit finished checkpoint on develop in current git-log style ending (Codex) or actual agent name. Update STATE before each commit/stop. Quote real output/counts/verbatim failures and screenshots/accepted findings/deferred risks in report with Agent. During work typecheck plus targeted tests; before final implementation checkpoint full npm test and npm run build, affected native checks. Regenerate/check docs:map after source/contracts. Runner alone releases; no manual push/publish/tag.
