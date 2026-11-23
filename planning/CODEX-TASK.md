## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (FIX-health-mixer-v3)
Done: cycle break, buildInstrumentScore, rackProblem, playbackSync, Mixer/TrackStrip, LiveWorkspace; health:check OK; full npm test 7565/7577
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none of this task's

# Task

Status: done
Kind: fix
Id: FIX-health-mixer-v3
Release: mixer-v3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: QA-mixer-v3
Owns: src/shared/music/ (cycle files only), src/renderer/src/components/music/Mixer.tsx, src/shared/music/instrumentScore.ts, src/shared/music/rack.ts, src/main/audioPlaybackIpc.ts, src/renderer/src/components/live/LiveWorkspace.tsx, planning/reports/FIX-health-mixer-v3.md
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; weakening tests; no behaviour change

Tests: npm run typecheck; npm run health:check; relevant mixer/instrumentScore/rack tests; full npm test once before the last commit

# Goal
`npm run health:check` fails with 7 new serious regressions (see planning/reports/QA-mixer-v3.md). Make it pass with behaviour-preserving refactors: break the dependency cycle (midiFx, mixerSnapshotModel, model, noteTransforms), split Mixer/TrackStrip, buildInstrumentScore, rackProblem, playbackSync, LiveWorkspace below threshold 40 or back to baseline.

# Manager decisions
- Do not run `health:check --update` unless a function genuinely cannot be reduced; then log it for the manager.
- Pure extraction only; clip waveforms/thumbnails unchanged.

# Done when
health:check passes; typecheck and affected tests pass; then re-run QA-mixer-v3 health step and note it in the report.
