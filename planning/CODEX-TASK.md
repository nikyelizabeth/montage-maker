## STATE (updated 2026-11-17T01:40 by claude-opus)
Last commit: 60885030a cp1; (this commit) cp2 main wiring; a5b2edca6 manager-requested command map row
Done: cp1 engine + protocol 41 + measured table; cp2 main PdcPoller.setLowLatency (session state, re-sent after restart, off at session end) + IPC audio:pdc:lowLatency + preload; notices carry lowLatency/liveSamples. Full npm test 5727/5717 pass/0 fail/10 skip, test:native 128/126/0/2, build ok.
Next action: none in this task (partial). Visible toggle + help + shots = queue/R12b-low-latency-record-mode-b.md.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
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

## Manager note 2026-11-17 01:12 (do this FIRST, before your next commit)
develop is red: test/commands.test.ts "the command map document lists every command id" fails because R12b-resampling-b added
music.recordSource but its docs/spec/2026-11-03-ui-command-map.md update was left UNCOMMITTED in this worktree (it also blocks
lane B's validated merge). Check `git diff docs/spec/2026-11-03-ui-command-map.md` only adds the music.recordSource row, run
`node --import ./test/ts-hooks.mjs --test test/commands.test.ts`, and commit just that file:
"1.6.12 docs: command map row for music.recordSource (resampling-b follow-up)". Then continue your task.
