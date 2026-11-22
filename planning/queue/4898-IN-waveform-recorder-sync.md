# Task

Status: queued
Id: 4898-IN-waveform-recorder-sync
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: medium
Owns: src/main/ingest/sync.ts, src/shared/ingest/sync.ts, test/ingest-sync.test.ts, docs/help/video/sync.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-sync.test.ts; harness check via planning/hw.ps1; final full npm test and build
Depends: 4897-IN-timecode-sync
Output: validated commit SHA(s), screenshots, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 dual-system sync; J3 video podcast. Covers: PW-4 (waveform sync, external recorder matching BWF/iXML).

## Goal
Audio-waveform correlation sync (camera scratch audio vs external recorder) plus recorder matching by BWF/iXML metadata (timecode, scene/take, file name); shows match + confidence, manual override, drift detection. CPU fallback path; reuse 4856-MC-audio-sync correlation if present; correlation library licence recorded.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when generated camera/recorder fixtures prove known offsets/drift and ambiguous/silent refusal; manual override/undo/reopen works; CPU fallback and lock cancellation are tested; a real harness screenshot shows the match/confidence workflow.
3. Validate, document, commit (generic checkpoint 3).
