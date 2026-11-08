# Task (DRAFT - Lane A refresh required)

Status: draft
Id: CC1-readiness
Release: 1.6.17
Lane: A
Agent: runner assigns at activation
Model: sonnet
Size: small
Owns: docs/adr/, docs/benchmarks/capture-decision.md, docs/architecture/, docs/FLAGS.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; review source-to-ADR/gate evidence ledger; no runtime pass implied; final full npm test and npm run build; native checks if affected
Depends: PQ8-refresh; PLAN-capture-prototype complete; G-CAPTURE owner record for adoption
Output: validated commit SHA(s), evidence report, real screenshots where relevant

## Goal and preserved acceptance
CC-1 E05 I06. Refresh A MediaRecorder vs B WebCodecs/writer vs C native/FFmpeg evidence. Native adoption only if clear 4K60/pacing/reliability win over B plus all Windows torture tests. I06 PRODUCTION MIGRATION needs scoped owner gate; no decision means path B/Chromium fallback preparation, never implicit I06 approval. Writer/separate audio/recovery ship regardless.
Architecture status: compatible work APPROVED IMPLEMENTATION; CC1 documents TARGET; E05 stays EXPERIMENT; I06 production writer/backend adoption is PRODUCTION MIGRATION behind scoped G-CAPTURE owner approval. No automatic migration.

## Numbered checkpoints (1-3h each)
1. Audit current code, contracts and dependency evidence; name exact files/test commands/fixture hashes. Done when missing behavior and source-acceptance lines are mapped, dependencies/gates confirmed or dependent slice waiting, and verified work is not repeated.
2. Deliver the smallest missing slice. Done when: ADR records measurements/fixture hashes, scoped owner decision or gated remainder, fallback/rollback, IPC/grants, DRM limits, 100/125/150/200% DPI and physical multi-monitor model. No new process/engine or libobs without applicable owner/licence review.
3. Verify/document/commit. Done when targeted and binding checks have real quoted output, measured acceptance evidence, current help/tutorial and actual screenshots, current map/STATE/report, and validated commit. Split before review if a checkpoint exceeds 3h without dropping any criterion; gated adoption remains explicitly blocked while independent compatible work completes.

## Binding acceptance and execution rules
Read docs/MAP.md and each touched module README/contract, security, timing, lifecycle and media-access contracts before code. Narrow Owns to exact symbols at activation. Audit current code/latest benchmark and journey evidence; add missing behavior only. Pure shared logic has no Node/Electron imports. Reuse Library/jobs, unified Player, operations/undo, VOR, SA4 links, shared markers/presets/colour and UX components/tokens; no competing clock/player/recorder.
Every applicable verbatim line in source-acceptance.txt is acceptance. The 4100 core-only override and current RELEASE-MAP milestone names supersede stale numbers. Deferred ST-9/ST-10 and Capture-depth features stay out. Earlier unreleased dependencies need verified reports/contracts; this draft proves no implementation or gate approval.
Explicit action and OS permission, unmistakable indicator and immediate Stop. No DRM bypass. Protected inputs/derivatives/rolling buffers/frames/presets/metadata/logs/backups never plaintext on disk or shared cache. Central security/project-state/media access only; unsupported safe paths refuse. S1 keyed per-profile stores, no cross-profile dedupe/equality oracle or hidden/decoy exposure; lock revokes pixels/sources; protected Library source requires per-session confirmation. Private Browsing stores no identifying history/URLs. S2 retain actual outputs plus recipe/provenance; S3 realistic large/old/incomplete/protected kill/restore fixtures. Originals and only recoverable copies preserved.
Persisted data: formatVersion/writer app version, unknown fields retained, safe newer refusal, atomic verified writes/backup/migration/rollback. No engine/data replacement or new security policy without applicable recorded owner gate: I06/G-CAPTURE, G-DATA/G-MIGRATE/G-MEDIA/G-GPU. B with Chromium fallback never implies I06 approval. Writer/separate continuously finalized audio/recovery required regardless of backend. No libobs without owner licensing review. No new process/engine without approved gate; approved processes use PQ1 local redacted supervision. Browser sources untrusted/sandboxed/no Node/file with scoped grants; no cloud work/uploads/accounts/purchases/software installs.
F06 protects RT audio and recording; no RT IPC/disk/locks/renderer waits. Services lazy, video-only never starts DAW; switching never interrupts work or changes project content. New UI follows ux-guidelines/shared components/tokens/gestures/undo; variant needs written reason. Quick/Standard/Pro preserves content and modified values; commands searchable, keyboard/canvas alternatives, reduced motion/pseudo-locale/logical CSS.
User-visible feature ships current docs/help/<studio>/<feature>.md, COVERAGE entry, inspected real app-harness screenshots; newly possible journey stage ships tutorial. Serves J2/J3/J7 recording stages, universal tools preserve all journeys. Codec/encoder/build changes update CODEC-LICENSING and notices; no defaults change or legal conclusion. Windows/macOS/Linux build/test/launch and on-target evidence labelled tested/unverified; retain beta/signing labels. Linux basic_text/unavailable keyring refuses protected secrets. Critical/high platform defect blocks its artifact; shared defect blocks all.
Tests: npm run typecheck and actual targeted files selected at checkpoint 1, including encryption/integrity/recovery/recording/parity regressions. Final implementation checkpoint runs full npm test and npm run build once; native build/tests if affected. Hardware via powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 test-native/test-rt/check ...; isolated MONTAGE_USER_DATA/MM_DATA under TEMP only. Source/contract changes regenerate npm run docs:map and check npm run docs:map:check. Never quarantine safety tests; flaky fail-then-pass goes in docs/FLAKY.md. Quote actual output, not assumed success.
Commit rule: validated checkpoints commit on develop after relevant checks, subject '1.6.17 Capture: <Id> ... (<Agent>)'; update STATE before every commit and stop. Report Agent, journey status first, actual SHAs/output/screenshots/findings/deferred risks. No master/tags/main checkout/stable data/runner edits, no hand push/tag/publish. Runner alone releases after gates.
