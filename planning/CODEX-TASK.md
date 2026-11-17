## STATE (updated 2026-11-17T00:00 by claude-opus)
Last commit: (this commit) R12b-low-latency-record-mode cp1
Done: cp1 - Pdc.h `live` tracks + Plan::liveLatency (live path never waits, total still covers every path); Controller::setLowLatency/lowLatency/liveLatency (re-plan + re-publish, off = normal plan); tap latency = out + master edge; protocol 41 `pdcLowLatency {on,tracks}` (refused during a take), getPdc lowLatency/liveSamples; TS audioProtocol LOW_LATENCY_PROTOCOL + validator; pdc_test measured table + restore; test/lowLatencyRecord.test.ts 3/3.
Next action: cp2 - main-process LowLatency client (armed graph track ids -> pdcLowLatency, off on stop/exit/restart), recorder strip toggle + Ctrl K command, help page docs/help/music/low-latency-recording.md + COVERAGE + shots.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-low-latency-record-mode
Release: 1.6.13
Lane: A
Size: medium
Depends: none
Owns: native/audio-service/**/pdc*, native/audio-service/**/latency*, native/audio-service/**/record*, src/shared/**/lowLatency*, src/renderer/**/music/**/record* (mode toggle only), test/**/lowLatency*, docs/help/music/**/low-latency*, planning/reports/R12b-low-latency-record-mode.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; changing Scarlett device settings
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; QUIET RT soak miss/overrun not worse than baseline
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Low-latency record mode: minimize PDC monitoring latency while recording; safe restore on exit; never block RT thread.

Hardware: Scarlett Solo 3rd gen + QUIET mandatory for acceptance soaks; owner presence preferred.

## Checkpoints
1. Mode switches monitoring path + measured latency in report. Done when native tests + quoted latency table.
2. UI toggle + help; restore on exit. Done when tests prove restore; shots.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.
