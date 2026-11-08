# Task (DRAFT - Lane A activation audit required)

Status: draft
Id: PQ4-help-onboarding
Release: 1.8.17

Lane: A
Model: haiku
Size: small
Owns: docs/help/, docs/journeys/, src/renderer/src/
Must-not-touch: stable checkout/data, runner/release scripts, locks, unrelated modules/queues
Tests: npm run typecheck; targeted tests fixed in checkpoint 1; npm test; npm run build; native/RT/harness where applicable
Depends: CP4-scroll, CP5-quick-clip, ST9-annotation, ST10-local-OCR, CP6-history, CP10-scheduling, CP8-mic-cleanup, CP11-gameplay-residual, CP13-designer-tools, CC7-browser, CC8-timeline-frames, CC9-formats-batch, G9-CAP2-HDR
Output: validated commit SHA(s), report, real evidence

## Goal and acceptance
Skippable onboarding, offline F1/context help, truthful steps/shortcuts/limits/troubleshooting, COVERAGE and new-stage tutorials. Feature tasks already ship their pages; integrate here. Quick/Standard/Pro never hide modified data; command search works.

Journey stage: J2/J7 capture stages; J4/J5

## Numbered checkpoints
1. Audit contracts/current behavior/source ledger/baselines; predeclare exact files, test fixtures and tolerances. Done when every applicable criterion maps to verified behavior or a bounded missing change, with dependency and rollback evidence.
2. Complete only the missing compatible slice. Done when: Real app-harness screenshots match behavior; offline protected help works; first-hour save-close-reopen tutorials pass; coverage links resolve.
3. Verify/document/commit. Done when actual relevant tests/typecheck plus final full test/build are quoted, required safety/hardware checks pass, help/tutorial/screenshots/map current and validated work committed.

## Binding shared acceptance
Read source-acceptance.txt in full; every applicable requirement is acceptance. Historical numbers never override the current milestone. Read docs/MAP.md and touched module README/contracts plus security/media/project/timing/lifecycle/UX contracts before code. Narrow draft Owns roots to exact symbols at activation, no unrelated edits. Each checkpoint targets 1-3h; split before activation when needed without losing criteria.

Reuse capture source model/recorder/segments/recovery, Jobs, crop/VOR/TextSpec, analysis cache, Library, Send-to/link model, commands/undo, shared components/tokens/i18n. Originals never overwritten; retain actual nondeterministic outputs and recipe (source hashes, operation/model/version, parameters, seed, licence). Workspace switching immediate/nondestructive; preserve content/plugin/recording/export state. Video-only never starts audio service; RT never waits on IPC/disk/locks/encoder/network. Priorities: RT audio, recording/live, interaction, preview, export, optional AI. Bounded RAM/VRAM/disk, CPU fallback or truthful unavailable capability.

Explicit user action/OS permissions; unmistakable indicator/immediate Stop; no DRM bypass/silent unrelated audio. Handle revoke/disconnect/minimize/resize/close/profile lock safely. Main sole security owner; protected pixels/audio/text/OCR/index/preset/history/temp/backup never plaintext disk/shared cache/cross-profile. No keys to audio/renderer/untrusted source. Private Browsing no identifying URLs/history/backups; hidden/decoy not enumerated. Clipboard explicit and guarded. Browser sources sandboxed, minimal brokered permissions, no Node/file/profile/key access or imported OBS plugin execution.

Persist with current versioned atomic write/backup/refusal contracts; preserve unknown fields; successful restore required, no destructive migration. Actual capture adoption needs recorded G-CAPTURE approval. G-TEXT/G-DOCS/G-DATA/G-MIGRATE/G-MEDIA/G-GPU apply to replacements/migrations as appropriate, never inferred/self-approved. Keep existing implementation and recovery fallback; absent approval blocks only dependent mutation. No new engine/process/security policy approved by this draft.

Proprietary-safe licensing: no GPL/AGPL product bundling/linking without review AND owner agreement, no libobs; LGPL only dynamic/user-replaceable with terms/notices. Record dependency/model/media licences; code licence does not grant model/SDK/codec rights. No purchases/signing/accounts/reference installs. Licence-blocked features remain DEFERRED with interface plus DEFERRED-FEATURES entry (reason, unblock, owner decision), never silently removed. Codec/encoder/FFmpeg change updates CODEC-LICENSING and notices; no licensing-driven defaults/build change without owner decision.

Windows/macOS/Linux acceptance: CI/tests/launch smoke per artifact (Linux xvfb as needed); label absent hardware/platform untested. Linux basic_text encryption refusal and macOS unsigned-beta/update limits retained. Platform critical/high blocks affected artifact; shared critical/high blocks all affected platforms. Never quarantine/weaken security/encryption/integrity/recovery/recording/parity tests.

Every visible feature ships current offline docs/help page, COVERAGE, real app-harness screenshots and tutorial for newly possible journey stage. Shared UX gestures/shortcuts/Inspector/undo/components/tokens; variants need written reason. Keyboard/list alternatives, focus/screen-reader/reduced-motion, pseudo-locale; Quick/Standard/Pro never lose data. Use existing i18n, locale formats/logical CSS.

## Validation and commit rule
npm run typecheck and targeted node --import ./test/ts-hooks.mjs --test test/<audited-feature>.test.ts during work. Checkpoint 1 selects exact existing or explicitly new tests; placeholders are not executed evidence. Full npm test and npm run build before last task commit; affected native/audio adds build:native, test:native and RT/soak. App/hardware via planning/hw.ps1; isolated MONTAGE_USER_DATA/MM_DATA under TEMP. Regenerate/check docs:map after source/contract changes.
After relevant tests pass commit validated checkpoints on develop: "<release> <area>: <Id> ... (<Agent>)". Update STATE before commit/stopping, HANDOFF/CHECKLIST at stage completion. Reports/log include Agent, real output/counts/failures, hashes/screenshots/review/deferred risks and SHA. Runner alone publishes; no manual push/tag/publish or stable/main checkout/data/automation/lock edits.
