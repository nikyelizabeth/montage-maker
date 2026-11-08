# Task (DRAFT - Lane A refresh required)

Status: draft
Id: P-bench-journeys
Release: 1.8.6
Lane: A
Model: sonnet
Size: small
Owns: journey/benchmark harness and generated fixtures, docs/benchmarks/real-world/live-1.8.6.*, docs/journeys
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; exact targeted tests selected in checkpoint 1; full npm test/build before final implementation checkpoint; affected native/hardware checks via lock
Depends: P-studio-panel, P-iso-panel, P-replay-save, P-noise-monitor, P-captions-output, P-switch-panel, P-graphics, P-soundboard, P-macro-pads, P-guests-media, P-colour-parity, P-debt-flags
Output: validated commit SHA(s), report, real checks and applicable screenshot paths

## Goal and acceptance
Source IDs: T03/QB/WJ. Journey: J2 streaming with scenes, J7 recorded live class; preserve J1 Music/Combined continuity.

Live vs OBS internal rerun same PC/fixtures/settings/versions: 1h 1080p60/1440p recording, 2h local stream simulation, switching plus captions/guests/replay load. Done when npm run journeys passes possible/new J2 streaming/J7 live-class stages with real save/close/reopen/hashes and J1 Music switch continuity; previous Live ratchet no regression, drops/xruns/latency/quality/resources/workarounds measured. No installed reference/account purchase; unavailable comparison partial.

## Numbered checkpoints
1. Audit current slice/contracts and latest Live benchmark/journey gaps. Done when exact file ownership/symbols, existing targeted test commands, prerequisite done commits/gates, source criteria and fixture hashes are recorded; no verified work repeated.
2. Implement missing compatible behavior only. Done when the concrete Goal and acceptance checks above pass with real outputs, safe fallback and no unsupported success claim. Keep incomplete controls hidden; split if slice exceeds 1-3 hours.
3. Verify and document. Done when targeted/typecheck plus required final full tests/build and relevant hardware/native checks are quoted, real harness evidence inspected, help/tutorial/coverage updated, docs map checked and validated checkpoint committed.

## Binding acceptance and execution
Read docs/MAP.md and touched module READMEs, security/project-state/media-access contracts and docs/spec/ux-guidelines.md before code; narrow draft Owns to exact files. Checkpoint work is 1-3h maximum; split before review if larger without losing acceptance. Full source-acceptance.txt requirements apply to current milestone; historical numbers never override it, explicitly future items stay unscheduled.

Reuse current dedicated hidden Chromium Live renderer, capture source/writer/guard, jobs, encrypted Library, preview shaders/layout maths, shared clock/TextSpec/colour/effects and non-blocking DAW tap. No encode/network/AI wait, IPC/disk/locks on DAW RT; drop-on-full. Lazy services; video-only never starts audio. Adaptive CPU/RAM/VRAM/disk/encoder budgets, CPU/offline fallback or honest unsupported notice. No real-time 32K or shared GPU-resource redesign.

No new engine/process/security policy or production migration here. Require scoped G-CAPTURE and applicable G-TEXT/G-DOCS/G-DATA/G-MIGRATE/G-MEDIA/G-GPU owner approval before adoption; keep current path and independent work when absent. I04 consumes completed E03/E06, T03 verifies integration. Main alone owns security. S1 per-profile keyed storage/no equality oracle; S2 actual output AND recipe retained; S3 protected/hidden/decoy/large/incomplete-recording kill/restore/rollback fixtures.

Protected sources/ISO/replay/transcripts/derivatives/backups never touch plaintext disk/shared cache. Locked/hidden/decoy isolation, explicit OS capture permission and immediate Stop/notice apply. Private Browsing writes no identifying history/backups. PQ-1 audited process diagnostics local/redacted, no automatic upload. PQ-2 formatVersion/app version, unknown-field preservation, newer-version refusal/read-only, backup then atomic migration, restore as copy; pre-migration backup retained at least 30 days encrypted. Workspace switches never lose data/plugin state or interrupt recording/export. Previewable/undoable operations; sources unchanged.

Windows/macOS/Linux builds/tests with named artifacts and honest gaps; synthetic/local tests separate from physical 2+ cameras/capture cards/mic sync/monitor/DPI/real endpoints/macro pads. Hardware untested unless actually run; unavailable hardware blocks if it conceals critical/high risk. Hardware/app checks via planning/hw.ps1 and isolated MONTAGE_USER_DATA under TEMP, never stable checkout/data. No quarantine/weakening of encryption, integrity, recovery, recording safety or preview/export parity tests.

UI reuses shared tokens/components/commands/Inspector, terminology/gestures/undo; studio variants require written reason and consistency QA. Quick/Standard/Pro never alter content or hide saved data. Keyboard/list alternatives, screen-reader/contrast/reduced-motion acceptance; strings i18n/logical CSS. Each visible feature ships current docs/help/live page (usage, shortcuts, limits, troubleshooting), COVERAGE and inspected real harness screenshot; new J2/J7 stage ships truthful tutorial. Help works offline/protected.

Licence-sensitive: audit exact noise-suppression/WebRTC/signalling/HID SDK/model weights/fonts/presets/media/codec terms, record docs/DEPENDENCIES.md. No libobs/GPL/AGPL bundle without review plus owner agreement; LGPL dynamically linked/user-replaceable only with obligations. No purchase/account/signing. If policy blocks feature, preserve interface, add DEFERRED-FEATURES entry with reason/unblock/owner decision and report it. Codec/encoder/FFmpeg changes update CODEC-LICENSING/notices; no default/build-policy switch without owner. RH-2 browser/extension boundaries remain; RH-3 protected E2E storage default, Authorized cloud processing per-job consent only, Standard cloud non-protected opt-in; no hosted implementation authorized.

Commit rule: after relevant tests pass commit finished checkpoint on develop in current git-log style ending (Codex) or actual agent name. Update STATE before each commit/stop. Quote real output/counts/verbatim failures and screenshots/accepted findings/deferred risks in report with Agent. During work typecheck plus targeted tests; before final implementation checkpoint full npm test and npm run build, affected native checks. Regenerate/check docs:map after source/contracts. Runner alone releases; no manual push/publish/tag.
