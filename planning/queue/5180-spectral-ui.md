# Task

Status: queued
Model: sonnet
Id: spectral-ui
Release: 1.8.9
Lane: A
Size: large
Owns: src/renderer/src/components/music/ (spectrogram editor), src/shared/commands.ts + panelRegistry.ts (registrations), i18nCatalogue.ts, test/, docs/help/, planning/app/checks/spectral.mjs
Must-not-touch: stable checkout/data, runner scripts
Tests: npm run typecheck; component tests; harness check via planning/hw.ps1; npm test; npm run build
Depends: spectral-engine
Output: validated SHA(s), planning/reports/spectral-ui.md

## Goal
Spectrogram view in the audio editor: select time-frequency regions, choose attenuate/heal/remove, A/B preview, apply as nondestructive recipe, render in place. Keyboard + numeric alternatives for every region gesture. Journey: J3, J4.

## Checkpoints
1. Platform fit note + control priority tiers; reuse waveform editor docking/zoom. Done when written.
2. Spectrogram render (bounded memory, worker/off-main-thread), region tools, A/B, undo. Done when real harness repairs a fixture click, A/B toggles, apply/undo/save/reopen work, keyboard-only works.
3. Help page, F1 help, COVERAGE, screenshots in all themes, tutorial for the cleanup stage. Done when shipped and inspected.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: spectral-ui ... (Claude)`.
