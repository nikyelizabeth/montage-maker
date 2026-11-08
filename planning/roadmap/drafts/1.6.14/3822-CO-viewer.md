# Task (DRAFT - Lane A refresh required)

Status: draft
Id: CO-viewer
Release: 1.6.14
Lane: A
Model: sonnet
Size: small
Owns: bounded existing Preview/display adapters, src/shared/colour/, test/, docs/help/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queues outside activated task
Tests: npm run typecheck; targeted feature tests; full npm test and npm run build at final checkpoint; affected native checks; stronger source obligations preserved
Depends: CO-HDR-metadata; CO-icc; E03 evaluated; E06 completed
Agent: runner assigns at activation
Output: validated commit SHA(s), real command evidence and report

## Goal and acceptance (PW-2 I04 CO-HDR)
APPROVED IMPLEMENTATION: common colour-managed viewer transforms, ICC calibration profiles, log/gamut detection/override; HDR on proven displays otherwise tone-mapped SDR.

## Numbered checkpoints (1-3 hours each)
1. Audit current code/contracts and acceptance sources. Done when exact missing symbols, bounded ownership, prerequisite reports, fixtures and test commands are recorded without repeating verified work.
2. Complete the smallest compatible slice. Done when: SDR fallback always works; monitor/profile change invalidates once; measured output and screenshots separate OS/display gaps; no untested HDR flag bypass. Split further before review if work exceeds three hours; retain all remaining criteria and keep partial controls hidden.
3. Verify/document. Done when actual targeted/typecheck and final task test/build output are quoted, required harness screenshots inspected, help/tutorial/traceability current, map checked when applicable, and validated checkpoints committed.

## Binding acceptance and execution
DRAFT ONLY: Lane A refresh required against current implementation, exact module contracts, prerequisite reports and release map before activation. Read 00-overview.md and applicable full source-acceptance.txt requirements; explicitly future work remains deferred.
Read docs/MAP.md, every touched module README, docs/SECURITY.md, concept-model, ux-guidelines, colour-policy, VOR/render-plan and derived-assets contracts; narrow Owns to exact files/symbols. Respect dependency directions and central security/project-state/media access.
ONE PROJECT, MULTIPLE VIEWS, NO LOSS OF CONTENT/RECORDINGS/PLUGIN STATE. Video-only never starts audio. Current FFmpeg/WebGL/Canvas paths remain; no production migration without recorded applicable G-GPU/G-MEDIA/G-DATA/G-MIGRATE owner decision. E03 EXPERIMENT, I04/T02/T03 APPROVED IMPLEMENTATION only. E06 prerequisite is not waived.
Nondestructive validated operations with preview, one undo transaction, safe defaults, old-project unchanged output and unknown-field preservation. Keep actual derived outputs plus recipes/provenance; never overwrite sources. Protected media/derivatives/LUTs/profiles/analysis/temp/backups stay per-profile encrypted, never plaintext disk/shared cache. S1 keyed isolated stores/no equality oracle; S2 actual nondeterministic output retention; S3 realistic restore fixtures. Lock/cancel clears views/workers. Unsupported safe paths refuse. Inputs untrusted/bounded; no cloud without explicit per-job consent; no purchases/accounts/legal conclusions.
Each VOR op declares typed params/units/version, colour/alpha/order, backend capabilities, CPU/fallback, live/offline status, cost/reduced preview, RoI/halo and EN-8 golden tolerances before measurement. Preview may lower quality explicitly; export full quality. Separate five-stage import/edit/preview/playback/export and specification/detected/tested support.
UI reuses tokens/components/gestures/undo terminology; studio variant requires written reason/QA. Quick/Standard/Pro never discard content. Ship real tested help/COVERAGE, inspected app-harness screenshots and newly possible journey tutorial. English i18n ICU/locale formatting/logical CSS/pseudo-locale. No fake controls.
Windows/macOS/Linux apply; actual platform gaps recorded tested vs unverified. Codec/library/FFmpeg changes update CODEC-LICENSING and notices; no default/build licensing switch without owner. Never weaken/quarantine encryption, integrity, recovery, recording, protected media or parity tests.
Checks: typecheck + targeted tests while working, full npm test and npm run build before final task checkpoint; affected native checks. K5/K6/C1-C4 original full npm test TWICE obligation retained. Hardware/harness via planning/hw.ps1 with isolated TEMP data. Regenerate/check docs:map after source/contract edits. Quote actual outputs/counts/failures; absent test names must be added and exact commands recorded at activation.
Commit rule: each validated checkpoint on develop, "<release> <area>: <Id> ... (<Agent>)" after checks; STATE before commit/stopping; HANDOFF/CHECKLIST at completed stage. Report Agent, journey status first, actual evidence/screenshots/findings/deferred risks. Runner alone publishes; no manual push/tag/publish or stable checkout/data/runner edits. Historical commit subjects receive agent suffix; old prep references resolve to3848.

