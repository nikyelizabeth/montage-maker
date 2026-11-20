## STATE (updated 2026-11-20T10:00:00Z by claude-opus)
Last commit: e9dccb451 1.6.11 automation: DAW-E7c stale re-promotion closed (claude-opus)
Done: cp1, cp2, cp3 (2bcd245e6), cp4 + report (67110c376); UIREVIEW 44aa72516 + fix 51aac1af1; stale re-promotion closed this session
Next action: none; task done (runner promotes the next queue file)
Failing: none (automationControl+Record+Snapshot+Plugin+Modes 24/24)
Files in progress (uncommitted): none of this task's (unrelated dirty planning/app shots and reports left uncommitted, not mine)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-E7d
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E7c
Owns: src/renderer/src/components/music/Mixer.tsx (strip automation mode button only), the track header automation button in src/renderer/src/components/music/Arrangement.tsx, src/renderer/src/components/music/AutomationLane.tsx, src/renderer/src/store (automation mode + recorder wiring), src/shared/music/automation*.ts, src/shared/commands.ts (registry entries), the DAW-E7d block in src/renderer/src/styles.css, docs/help/music (automation page + images), planning/app/checks/daw-e7d-automation.mjs, test/automation*.test.ts, planning/reports/UI-FEATURE-INVENTORY.md (rows)
Must-not-touch: stable 1.2.0, native/, project format version, baselines

## Goal
The user-facing part of DAW-E7 (DAW-E7b cp4): per-strip automation mode (off / read / write / touch / latch / trim) in the mixer strip and the track header (one shared state, one registry command), live gestures recorded through `AutomationRecorder` + `recordCommand` (src/shared/music/automationRecord.ts, done) as one undo step per gesture, plugin lanes addable from a slot's parameter list.

## Checkpoints
1. Mode state: per strip mode kept in the renderer store and persisted with the project UI state (NOT the music section; no format change); one command `music.automationMode` in src/shared/commands.ts (Ctrl K). Mixer strip button and track header button show the same mode (shared SegmentedControl / menu button from the component library, no one-off control). Done when: a unit test shows both views read one state and the snapshot (`buildAutomationSnapshot` `modeOf`) follows it.
2. Recording wiring: fader / pan / dry-wet gestures feed `AutomationRecorder` (touch on pointer down, value on move, release on up, transport start/stop from the transport store); a finished gesture goes through `musicCommand(recordCommand(...))`; while a gesture overrides a lane its curve id is in `overridden` for the snapshot. Done when: test that touch/latch/write gestures on a fader produce one undo step each (store level, like test/automationRecord.test.ts).
3. Plugin lanes: "Automate parameterâ€¦" in the plugin slot menu lists the plugin's parameters (if DAW-E7c cp4 provided a parameter list; otherwise only "Automate dry/wet") and creates a `pluginParam` / `pluginMix` lane via `automationAddPoint` with `create.param`. Done when: unit test creates both lanes from the menu entries.
4. In-app check + docs: one check (planning/app/checks/daw-e7d-automation.mjs) draws a ramp on a stub effect dry/wet lane, renders offline, compares with `snapshotValueAt`; screenshots in all 7 themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) at 1366x768; help page docs/help/music/automation.md (modes, recording, plugin lanes, missing-plugin notice) with real images via `npm run help:shot`; inventory rows; queue UIREVIEW 3570c1. Done when: check passes, shots Read and compared, typecheck + full npm test + build pass.

## Manager decisions (made by DAW-E7b, claude-opus)
- Mode is UI/project-UI state, not music data (no music format change, no G4 gate).
- `off` ignores the lane (static value); `trim` records nothing and clamps to the property range (automationModes.ts).
- A lane whose plugin is missing stays in the project, unapplied, with its notice (automationPlugin.ts; already shown in the lane).
- Help text stays behind "?"/tooltips; no hint paragraphs in the strip.
