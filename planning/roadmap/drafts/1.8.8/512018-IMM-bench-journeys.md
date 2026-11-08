# Task (DRAFT - activation refresh required)

Status: draft
Id: IMM-bench-journeys
Release: 1.8.8 (Immersive audio; provisional numbering)
Lane: A
Model: sonnet
Size: small
Owns: scripts/bench/, docs/benchmarks/, docs/journeys/, planning/app/checks/ immersive checks, package.json, test/
Must-not-touch: stable checkout/data, runner scripts, unrelated modules, queues outside activated task, production migration without recorded owner gate
Tests: npm run typecheck; exact targeted tests selected at checkpoint 1; npm test; npm run build; affected native/RT/harness checks via planning/hw.ps1; npm run docs:map:check after source/contracts
Depends: IMM-debt-flags, IMM-help-i18n-demo
Output: validated SHA(s), exact command evidence, planning/reports/IMM-bench-journeys.md

## Goal and journey
Run T03 immersive mix/delivery and all previously possible journeys, save-close-reopen hashes and update/rollback/soaks. Measure stereo idle vs spatial CPU/RAM/latency/xruns, 200-track interaction and actual device/plugin limits; compare latest same-studio results with version/settings/fixture hashes/workarounds. Done when runnable npm scripts and actual J1 stage3/8/J4 stage5/7 evidence exist, no previous passing stage regresses, stereo has no spatial load/video-only no audio service; hardware/platform gaps honest, no fabricated reference scores or installs/accounts.

J1 mix/master/export and J4 sound-mix/delivery. Infrastructure preserves these stages and all existing journeys; component checks do not establish complete stage passes.

## Numbered checkpoints
1. Audit current symbols/contracts, prior evidence, source lines and bounded gap. Done when exact owned files/test commands/fixture tolerances/licence/platform dependencies are recorded and verified work reused.
2. Implement only stated slice, or evidence-based audit/no-op/deferral. Run T03 immersive mix/delivery and all previously possible journeys, save-close-reopen hashes and update/rollback/soaks. Measure stereo idle vs spatial CPU/RAM/latency/xruns, 200-track interaction and actual device/plugin limits; compare latest same-studio results with version/settings/fixture hashes/workarounds. Done when runnable npm scripts and actual J1 stage3/8/J4 stage5/7 evidence exist, no previous passing stage regresses, stereo has no spatial load/video-only no audio service; hardware/platform gaps honest, no fabricated reference scores or installs/accounts.
3. Verify and document. Done when relevant checks/typecheck and final full suite/build output are quoted, affected native/RT and stated real harness evidence is complete, help/tutorial/screenshots/map current, STATE updated and validated work committed. Unrun mandatory checks mean partial/blocked, never fabricated pass.

## Binding acceptance and execution
Read 00-overview.md and source-acceptance.txt: every applicable source requirement line is acceptance; current milestone overrides historical numbers. Reuse prior verified work. Read docs/MAP.md, touched module README and timing/lifecycle/security/project/media contracts before code; narrow Owns to exact files. Split any scope exceeding 1-3h checkpoints before review/QA without dropping acceptance.

One project/current mixer/graph/common sample-frame clock, shared automation/commands/undo/jobs/docking/Inspector/components/tokens. Keep discrete PCM, speaker layouts, beds/objects, monitoring and licensed Dolby distinct. Model has no arbitrary speaker maximum; device/plugin/file/CPU limits are measured and registered. Stereo buses stay stereo with zero spatial load; video-only never starts audio service. No RT allocation/IPC/disk/locks; resource setup off callback. Switching workspace/profile, lock, device loss, active recording/export preserve state and recoverability.

Sources never modified; retain metadata, actual derived outputs AND source-hash/version/parameter/licence recipes, safe Compare/Revert/Relink/Recreate and storage visibility where applicable. Protected audio/state/IR/calibration/temp/backups never plaintext on disk or shared caches; no keys in service/logs, hidden/decoy/two-profile isolation tested; Private Browsing leaves no identifying backups. No network/upload introduced. Persist version/writer version, preserve unknown fields where possible, backup/verify/atomic swap, refuse newer files safely; preserve pre-migration backup retention and actual restore. No G-DATA/G-MIGRATE/G-MEDIA/G-GPU or engine gate auto-approval; absent owner gate keep existing path and continue independent work.

Every visible feature ships current docs/help usage/shortcuts/limits/troubleshooting, COVERAGE, offline F1/context/search, real inspected harness screenshots and truthful tutorial for newly possible J1 mixing/mastering/export or J4 sound-mix/delivery subflow. Shared gestures/undo/shortcuts, keyboard and accessible list/numeric alternatives, screen-reader/focus/contrast/reduced-motion, i18n/plurals/locale formatting/logical CSS; studio variant needs written reason. Quick/Standard/Pro preserve content and reveal modified data. Immediate nondestructive workspace switching preserves tracks/objects/automation/plugins/recordings/exports, saved layouts and synchronized timelines.

Windows/macOS/Linux acceptance: actual tests/CI/native/build/launch/artifacts and relevant hardware/harness; label unverified gaps. Linux insecure basic_text keyring fails closed for protected credentials/profiles, macOS Keychain scope preserved. No installs/accounts/purchase/signature or legal conclusions. Official terms checked for code AND data: no GPL/AGPL product bundle without licensing review AND owner agreement; LGPL only dynamic/replaceable with terms; DEPENDENCIES and notices current. Dolby branding/certified renderer/consumer delivery only licensed and verified; otherwise keep adapter, hide unavailable controls, record DEFERRED-FEATURES feature/reason/unblock/owner decision and report. Same deferral rule for HRTF/ADM libraries. Codec/encoder/FFmpeg changes update CODEC-LICENSING/notices; no default/build switch for licensing without owner.

Run typecheck and exact relevant tests; full npm test/build before final task commit, affected native build/test/RT suites. Regenerate/check docs:map after source/contracts. Native/RT/app/GPU via planning/hw.ps1 lock wrapper in isolated TEMP MONTAGE_USER_DATA/MM_DATA, never concurrent heavy measurements. Never quarantine security/encryption/integrity/recovery/recording/parity tests. Only written new architecture/security design needs senior-engineer review; end-stage QA gets qa-engineer with actual outputs, never both for same step. Sonnet for native/RT/protocol/plugin/security/migration/recording/release and REVIEW/QA. Haiku UI tasks split discovered security/protocol behavior into Sonnet work.

Commit rule: after relevant tests pass commit each validated checkpoint on develop as "<release> <area>: <Id> ... (<Agent>)"; update STATE before each commit and stopping, HANDOFF/CHECKLIST for completed stages. Quote real outputs/counts/failures/screenshots, accepted findings/deferred risks and Agent in report. Runner alone promotes queues/merges lane B/releases/pushes/tags; never edit stable checkout/data or runner controls.
