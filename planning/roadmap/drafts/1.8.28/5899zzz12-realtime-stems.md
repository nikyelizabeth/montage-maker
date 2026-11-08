# Task (DRAFT - Lane A refresh required)

Status: draft
Id: DJ-realtime-stems
Release: 1.8.28
Lane: A
Model: sonnet
Size: medium
Owns: src/main/ai/, src/shared/music/, native/audio-service/, src/renderer/src/; corresponding targeted tests, feature help/tutorial and module contract; task report/STATE
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; queues outside activated task
Tests: npm run typecheck; targeted fixture/native/app tests bound at checkpoint 1; npm test; npm run build; native/RT/app via planning/hw.ps1 if applicable
Depends: DJ-performance-controls, DJ-set-safety
Output: validated commit SHA(s), Agent report and real evidence

## Goal and acceptance
DJ-4: Validate model code AND weights redistribution from official sources; local vocals/drums/bass/melody measured on CPU-only/integrated/discrete tiers; publish latency/quality/underrun limits before choice. Capability labels reflect measurements, late inference falls back to full mix without blocking RT; protected stems remain encrypted and output+recipe retained.

## Numbered checkpoints (split steps exceeding 1-3h before review/QA)
1. Audit delivered prerequisite APIs/tests and touched module contracts; narrow candidate Owns and bind real fixture paths/commands. Done when requirement-to-symbol/test coverage, measurable timing/quality/resource tolerances and dependency evidence are written; absent upstream prerequisites yield waiting, not duplicate implementation.
2. Complete the bounded behavior. Done when: Validate model code AND weights redistribution from official sources; local vocals/drums/bass/melody measured on CPU-only/integrated/discrete tiers; publish latency/quality/underrun limits before choice. Capability labels reflect measurements, late inference falls back to full mix without blocking RT; protected stems remain encrypted and output+recipe retained.
3. Validate and document. Done when listed relevant commands actually pass with quoted output, platform/hardware status and applicable review findings recorded, current help/tutorial/screenshots shipped, map fresh and verified checkpoint committed. Runner-only release instead records automatic result evidence and never edits product code.

## Binding execution rules
Draft only: activation refreshes versions, dependency task IDs, exact files/symbols and existing test commands. Read CURRENT-RULES, docs/MAP.md and each touched module README/contract. No new engine/process/security policy or production migration authorized. Read timing, media-access, project-state and recovery contracts; reuse existing common sample/rational clock, operation/undo, versioned atomic persistence, stable asset IDs, shared colour/TextSpec and capability adapters. Actual derived outputs and recipes stay durable. Video-only projects never start audio service. Callback never allocates or waits for IPC/disk/locks/renderer/inference; bounded queues, resource tiers and measured preloading. Protected media/analysis/recordings/caches stay encrypted per profile, never plaintext shared cache/log/temp. No weakened or quarantined safety/security/recovery/parity tests.

Official-source licence verification is required for every code library, model weight, dataset, format, controller protocol and SDK before selection; record docs/DEPENDENCIES.md and codec notices where relevant. No GPL/AGPL product integration without reviewed owner agreement; LGPL dynamic/replaceable with obligations. No purchase or signature. Blocked capability retains interface and gets a DEFERRED-FEATURES row (reason, unblock, owner decision) plus report. Streaming services and proprietary club-player USB export stay deferred; local user files only. Link, Serato/Traktor DVS signals and undocumented interchange are never presumed licensed.

Use shared UI tokens/components and command/toolbar/menu/context-menu/panel/inspector registries, feature inventory, i18n/logical CSS and existing gestures/undo. Keep every window/popup inside workArea, re-fit monitor changes and no unsolicited fullscreen. Ship current help/COVERAGE, inspected real app-harness screenshots and truthful tutorial at every newly possible journey checkpoint; PQ-4 checks completeness. Windows/macOS/Linux evidence distinguishes tested from untested; hardware tests go through planning/hw.ps1 and isolated TEMP profiles. No owner by-ear/by-eye checks. Planned fixtures/limits here are acceptance work, not asserted existing tests or measured results.

## Commit rule
Update STATE before each focused validated commit on develop with subject ending (Agent). Run typecheck and relevant tests; full npm test/build before final task commit, applicable native/RT checks under hardware lock. Regenerate/check docs:map after source/contracts. Obtain independent design/security review when applicable and stage-end QA review, following CURRENT-RULES model rules. Report Agent, actual counts/output/failures, SHA(s), screenshots, accepted findings, deferred risks and follow-ups; never fabricate passes or release manually.
