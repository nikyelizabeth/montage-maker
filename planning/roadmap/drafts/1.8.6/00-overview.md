# Live Studio pro 1.8.6 - DRAFT only

Agent: codex
Journey status: unchanged; J2 streaming with scenes/J7 recorded live class are planning scope. No new passing journey, code, hardware/platform or release gate verification claimed.

## Authority and activation
Only ignored drafts and required report/task-state/log written; no queues, tracked files, map or product edits. Current Lane B instruction overrides stale moved-to-develop footer: remain lane-b. Draft numbering 504001 onward follows explicit task; at activation map into PLAN5040 5042..5070 and 5073/5075/5076/5077 gates, not historical 5501..5599 or 1.7.2. Licensing-split decision shifts later releases by two when applied; current map still names 1.8.6. Refresh all unpublished versions consistently by milestone at activation, never published versions.

## Current audit and readiness
Baseline db47e5f on lane-b; git log develop..lane-b returned no output (no earlier lane-only commits). Eight exact inventory rows mark LS-3/SF-19/SF-21/LV-3/8/9/11/14 planned with no evidence. Targeted src/test search liveStudio/Studio Mode/WebRTC/replay buffer returned no matches. Filename search found sceneCapture/preview capture and MIDI live/capture, not proof of Live engine. RM-live-plus-docs and RM-capture-plus-docs verify requirement inventory documentation, not Live implementation. Re-audit exact files at activation; never rebuild/delete systems based on this filename audit alone.

Prerequisites: finished LS-1/LS-2 Live core/broadcasting, capture source/guard/crash-safe writer with E05/I06 scoped G-CAPTURE evidence; main-owned credentials; shared effects/brand kit/colour/TextSpec; AI/jobs/i18n/help/diagnostics/PQ-2. Earlier draft reports are not finished gates. Existing dedicated hidden Chromium Live renderer and separate audio graph/non-blocking DAW tap retained. I04 consumes finished E03/E06-backed transforms; T03 integration in bench/journeys/QA. No G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-TEXT/G-DOCS approval inferred; no new engine/process/adoption authorization.

Constraints/extension points for Lane A readiness incorporation (source outside Owns): independently budgeted program/ISO/replay sinks; stable scene/source ids/common clock; optional platform captions and vendor SDK adapters; short-lived scoped guest invitations/signalling without mandatory paid relay; shared TextSpec/colour/read-export-safe flag. Encoder availability is detected, not guaranteed; core CPU/offline fallback or honest unsupported notice; no cross-process GPU-sharing/real-time 32K promise.

## Proposed split (not activated)
26 implementation/support tasks exceed ~15 and normal 6-8 feature target. Three useful slices proposed, no new version assignments:
1. Production switching and safe recording: audit/model/Studio Mode, ISO budget/writer/panel, replay ring/save, noise/monitor; required PQ-8, I04/T03 and support.
2. Operator tools: local captions/output, auto-switch rules/panel, graphics, soundboard and macro pads.
3. Approved remote guests: invitation/signalling session and guest media/notice/record integration plus parity/soaks.
Each activated slice needs its own PQ-8, independent review/QA/prep/runner release and proportional debt/help/tutorial/i18n/demo/bench/journey evidence. Never delay slice 1 docs until slice 3. Narrow dependencies to already completed slices as appropriate; preserve all acceptance. Second part uses PLAN 5077za..5077zz only after manager map reconciliation; third range requires allocation. No map or queue modification now.

## Licensing and deferred scope
No new component declared licence-cleared. Audit noise suppression, WebRTC/signalling, STT/translation weights, vendor Stream Deck SDK, fonts/presets/media and encoders before selection. libobs remains excluded; generic hotkeys/MIDI/HID fallback retained. No account/purchase/relay contract/signature. A blocked feature keeps interface and at activation gets DEFERRED-FEATURES reason/unblock/owner decision (outside current Owns); no actual new deferral claimed by this draft. Stage 4 SRT/multistream/NDI/OBS control/post-stream package/new Music routing remain Live integration milestone. RH-2 browser-source regression and RH-3 cloud safety inherited, no new hosted service scheduled.

## Traceability and checks
Full source bodies in source-acceptance.txt; exact-byte hashes in source-acceptance.json; eight exact inventory rows in inventory-acceptance.csv; models/dependencies in task-index.json. Every task has numbered bounded checkpoints, concrete done-when checks and commit rule. D-005 and flags/debt explicit; no speculative refactor. Official support/advisory status measured at future PQ-8 activation, not assumed now. No full product tests/build/hardware for planning-only work.

Coverage: LS-3 scene/studio/ISO/replay/noise; SF-21 replay ring/save; LV-3 captions local/output; LV-8 rule engine/panel; LV-9 graphics; LV-11 soundboard; LV-14 macro pads; SF-19 guest session/media. I04 graphics/colour parity; T03 bench/journeys/QA; PQ-8 first, PQ-4/HD/PQ-3/PQ-7 separate tasks.

## Task index
- 504001 [PQ8-refresh](504001-PQ8-refresh.md) (sonnet)
- 504002 [P-contract-audit](504002-P-contract-audit.md) (sonnet)
- 504003 [P-scene-model](504003-P-scene-model.md) (sonnet)
- 504004 [P-studio-engine](504004-P-studio-engine.md) (sonnet)
- 504005 [P-studio-panel](504005-P-studio-panel.md) (haiku)
- 504006 [P-iso-budget](504006-P-iso-budget.md) (sonnet)
- 504007 [P-iso-record](504007-P-iso-record.md) (sonnet)
- 504008 [P-iso-panel](504008-P-iso-panel.md) (haiku)
- 504009 [P-replay-ring](504009-P-replay-ring.md) (sonnet)
- 504010 [P-replay-save](504010-P-replay-save.md) (sonnet)
- 504011 [P-noise-monitor](504011-P-noise-monitor.md) (sonnet)
- 504012 [P-captions-local](504012-P-captions-local.md) (sonnet)
- 504013 [P-captions-output](504013-P-captions-output.md) (sonnet)
- 504014 [P-switch-rules](504014-P-switch-rules.md) (sonnet)
- 504015 [P-switch-panel](504015-P-switch-panel.md) (haiku)
- 504016 [P-graphics](504016-P-graphics.md) (sonnet)
- 504017 [P-soundboard](504017-P-soundboard.md) (sonnet)
- 504018 [P-macro-pads](504018-P-macro-pads.md) (sonnet)
- 504019 [P-guests-session](504019-P-guests-session.md) (sonnet)
- 504020 [P-guests-media](504020-P-guests-media.md) (sonnet)
- 504021 [P-colour-parity](504021-P-colour-parity.md) (sonnet)
- 504022 [P-debt-flags](504022-P-debt-flags.md) (sonnet)
- 504023 [P-bench-journeys](504023-P-bench-journeys.md) (sonnet)
- 504024 [P-help-onboarding](504024-P-help-onboarding.md) (haiku)
- 504025 [P-i18n](504025-P-i18n.md) (haiku)
- 504026 [P-demo](504026-P-demo.md) (haiku)
- 504073 [REVIEW-1.8.6](504073-REVIEW-1.8.6.md) (sonnet)
- 504075 [QA-1.8.6](504075-QA-1.8.6.md) (sonnet)
- 504076 [prep-1.8.6](504076-prep-1.8.6.md) (sonnet)
- 504077 [R-release-1.8.6](504077-R-release-1.8.6.md) (sonnet)
