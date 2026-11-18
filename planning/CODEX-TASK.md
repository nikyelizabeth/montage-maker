## STATE (updated 2026-11-18 by claude-opus)
Last commit: 06c259c05 (cp1a) + cp1b (harness, help, report; this STATE)
Done: cp1 CM-1/2/7 wired to the Combined model (store/musicVideo/cmWave1.ts + assistState.ts, components/musicVideo/MusicVideoAssists.tsx), CM-8 drawer verified (pre-existing); cmWave1 6/6, help+offline 15/15, typecheck clean, build ok, harness r13-cm-wave1 13/13 (Mirage + Light shots). cp2 fidelity table vs CombinedV5 in planning/reports/R13-CM-wave1.md. Help music-video/music-video-assists.md + COVERAGE + OFFLINE-INDEX + offline help.
Next action: Manager deletes untracked src/renderer/src/musicVideo/ (first-draft copies); then ONE full `npm test` (3 attempts here ended without a summary) and `npm run docs:map`; then set Status done. Follow-up wave1b text is in the report (queue is Must-not-touch).
Failing: architectureScaffolding "ratchet passes on the real tree" — only because of the 3 stray untracked files above (quoted in the report).
Files in progress (uncommitted): src/renderer/src/musicVideo/* (stray, never commit)

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R13-CM-wave1
Release: 1.6.15
Lane: A
Size: large
Depends: R13-transport
Owns: src/renderer/**/combined/**, src/renderer/**/musicVideo/**, src/shared/**/mixerDrawer*, test/**/cmWave1*, docs/help/**/music-video*, planning/reports/R13-CM-wave1.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; qa:ui for touched pages
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Music Video studio CM wave1 (CM-1/2/7/8) + shared mixer drawer.

## Checkpoints
1. Wave1 surfaces wired to Combined model. Done when tests+shots.
2. Fidelity table vs boards. Done when report lists diffs.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.
