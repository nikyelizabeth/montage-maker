# Stage Studio 1.8.26 ? draft only

Agent: codex
Status: draft; no queue promotion or product implementation

## Scope and decisions
Acceptance: complete ST-1..ST-7 coverage with full task headers, explicit dependency graph, concrete numbered checkpoint tests and licence/safety gates. Touched area: planning drafts only, plus required task-state/report/log bookkeeping. No tracked product file changed.

Authority: planning/queue/5898-PLAN-1.8.26.md; ADDENDUM-STAGE-STUDIO-2026-11-07.txt; RELEASE-MAP.md; DECISION-2026-11-06-licensing-split.md; ARCHITECTURE-READINESS.md; ADDENDUM-PRO-WORKFLOW-2026-11-06.txt (PW-8); DIRECTIVE-2026-11-07-ui-ux-excellence.md; docs/MAP.md. Draft format follows drafts/1.6.12. Current Lane B task requires numeric draft names starting 589801; activation PLAN specifies letter queue names. Activation planner maps these drafts to 5898a..5898t, splitting oversized scope first, then zw/zx/zy/zz gates. Do not activate all 26 files into the 20 feature letter slots without the split.

## Proposed slices (activation decision required; no release-map edit authorized here)
There are 20 core feature/audit/dependency tasks plus i18n/help and four gates, exceeding both the ~8-feature activation guidance and ~15-task draft threshold. Preserve all requirements in three user-visible slices: (A) scripts/libretto/prompt book ST-1/2, six feature tasks plus dependency/audit; (B) safe cue player ST-3, five feature tasks; (C) rehearsal/paperwork/accessibility/projection ST-4/5/6/7, eight feature tasks. Add per-slice PQ-3/PQ-4 and REVIEW/QA/prep/release gates when activated. Assign versions and queue ranges from the current release map at activation; do not steal Lighting/DJ/1.9.0 numbers. Final cross-slice QA still tests complete Stage journeys. Current draft retains nominal 1.8.26 headers and complete dependencies for traceability, not approval to ship an oversized release.

## Reuse audit / readiness check
Verified current repository paths: src/shared/documents/model.ts is a pure asset-link contract whose comment explicitly says not wired to app; it is not a complete text editor. src/shared/music/timebase.ts provides common timing; existing tests include documentLinks.test.ts, timebase.test.ts, player*.test.ts, layers.test.ts and bgLayers.test.ts. MediaPlayer.tsx has subtitle-track handling; shared montage layers and renderer layer stores exist. Documents script/lyrics, full Sheets, local TTS and PW-8 runtime are roadmap prerequisites, not claimed implemented by this draft. AUDIT must verify their delivery and bind exact APIs; hold dependent work when absent. Do not implement duplicate editors, spreadsheets, clocks, recorder or show-control engines.

Design fits architecture targets by using stable event/word/scene/asset IDs, common clock, capability-tested output adapters, TextSpec, shared colour/layer pipeline, bounded preview and current encrypted project storage. No 32K realtime projection claim; sizes/precision follow render capabilities, measured preview/output tolerance and memory preflight. No new process, engine, storage migration or security policy authorized. Larger future needs remain extension points subject to their separate gates. Hardware timing/projection and cross-platform operation are untested in this planning session.

## Coverage and ordering
- 589801 `dependency-refresh`: PQ8; depends none.
- 589802 `reuse-contracts`: AUDIT; depends PQ8.
- 589803 `stage-script-layout`: ST1A; depends AUDIT.
- 589804 `musical-libretto`: ST1B; depends ST1A.
- 589805 `script-interchange`: ST1C; depends ST1B.
- 589806 `prompt-anchors`: ST2A; depends ST1C.
- 589807 `calling-print-sync`: ST2B; depends ST2A.
- 589808 `cue-plan`: ST3A; depends ST2B.
- 589809 `cue-runtime`: ST3B; depends ST3A.
- 589810 `output-routing`: ST3C; depends ST3B.
- 589811 `operator-console`: ST3D; depends ST3C.
- 589812 `panic-recovery`: ST3E; depends ST3D.
- 589813 `musical-track-rehearsal`: ST4A; depends ST3E.
- 589814 `line-learning`: ST4B; depends ST4A.
- 589815 `rehearsal-recordings`: ST4C; depends ST4B.
- 589816 `production-paperwork`: ST5A; depends ST2B.
- 589817 `schedules-reports`: ST5B; depends ST5A, ST4C.
- 589818 `surtitles-accessibility`: ST6; depends ST3E, ST1B.
- 589819 `projection-mapping`: ST7A; depends ST3E.
- 589820 `multi-projector-blend`: ST7B; depends ST7A.
- 589821 `internationalization`: PQ3; depends ST5B, ST6, ST7B.
- 589822 `help-tutorials`: PQ4; depends PQ3.
- 589823 `REVIEW-1.8.26`: REVIEW; depends PQ4.
- 589824 `QA-1.8.26`: QA; depends REVIEW.
- 589825 `prep-1.8.26`: PREP; depends QA.
- 589826 `R-release-1.8.26`: RELEASE; depends PREP.

ST-1: 589803?589805. ST-2: 589806?589807. ST-3: 589808?589812 (all cue types, waits/fades/follows, carts, routing, show/rehearsal mode, panic and recovery). ST-4: 589813?589815. ST-5: 589816?589817. ST-6: 589818. ST-7: 589819?589820. PQ-8: 589801; PQ-3: 589821; PQ-4: 589822. Privacy and licence requirements apply to every task, with explicit recovery/recording/export acceptance. No source requirement intentionally omitted.

## Licensing and deferrals
Flag Fountain/DOCX/PDF adapters, fonts, TTS engine/voices, pitch/stretch backend, DMX/Art-Net/sACN/OSC/MIDI SDKs and projector adapters for implementation-time official-source licence verification. No external library selected, no legal conclusion and no actual feature deferral made by this planning-only draft. Prefer existing approved adapters/own open-protocol implementation; any blocked feature retains its interface and gets the required DEFERRED-FEATURES record. QLab-style describes behavior only; no QLab code/assets, project-format support or compatibility assumed.

## Manager decisions carried forward
Use Lane A for all implementation and safety-sensitive work; Lane B creates draft only. Preserve release map and queues. Reuse roadmap foundations after verifying they exist. Pick safe explicit arming, rehearsal suppression and restart-disarmed behavior; retain all content and actual derived outputs. No production migration or owner approval inferred. Refresh task ownership, API names, commands and versions at activation; proposed new test filenames are future acceptance artifacts, not current passing tests.
