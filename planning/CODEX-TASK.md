## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) DAW-CARRY-5c CP5-6 docs, full checks, report; previous c11ec169 CP3-4, 9c8cdce8 CP1-2
Done: CP1, CP2, CP3, CP4, CP5, CP6
Next action: none (task done); UI review planning/queue/3454c1-UIREVIEW-DAW-CARRY-5c.md queued.
Failing: test/ui/qaUi.test.ts "controls … RenderMixDialog.tsx: 6 raw controls, allowed 4" (pre-existing, not this task)
Files in progress (uncommitted): none

# Task

Status: done
Output: 9c8cdce8, c11ec169, final CP5-6 commit
Model: opus
Agents: claude-opus
Id: DAW-CARRY-5c
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-CARRY-5b
Owns: src/shared/{viewIntentPolicy,uiSync,workspace}.ts, src/renderer/src/ViewApp.tsx, src/renderer/src/components/music/*, src/renderer/src/store/{viewUi,uiSync}.ts, src/main/{workspaceWindows,replicaRelay,windows}.ts, test/*.test.ts (related), docs/SECURITY.md, docs/PHASE-D-INTEGRATION.md, docs/help/music/*, docs/help/workspace/*, planning/app/checks/carry5*.mjs, planning/reports/DAW-CARRY-5c.md
Must-not-touch: native/, audio callback code, project format/migrations, encryption/keyring, release scripts, stable checkout
Tests: npm run typecheck; test/viewIntentPolicy.test.ts, test/intents.test.ts, test/uiSync.test.ts, test/windows.test.ts, test/detachedParity.test.ts; full npm test + build at the last checkpoint; planning/hw.ps1 check for carry5 harness checks

## Goal
The items DAW-CARRY-5b settled as "not in that task" (report planning/reports/DAW-CARRY-5b.md, CP6): tighten the video pop-outs' intent allowlist, design and (if review approves) light the level meters in the Music mixer pop-out, and document the arrangement-only peaks invoke exception.

## Manager decisions (already made in DAW-CARRY-5 / 5b, keep them)
- Pop-out edits go only through replica intents; main tags each intent with the panel from its own registry (`panelOfSender`); the editor runs `shared/viewIntentPolicy.checkViewIntent` first. Music panels write only `Project.music` (music-scoped step + Undo/Redo); Browser/unknown windows nothing.
- `VIEW_INVOKE` stays `audio:transport` only for audio; the only panel-scoped invoke is `VIEW_PANEL_INVOKE['audio:playback:peaks'] = ['arrangement']` (senior-engineer approve-with-changes, CP1 of 5b). File drop into pop-outs stays editor-only.
- `audio:meters` delivery to views stays closed (pinned in windows.test). If meters are lit in pop-outs, it is by a capped relay frame from the editor over `ui:*`, sent only to a view that asked for it (same "wants" handshake as the video meters), never by widening the delivery.
- Never break a working D3 video pop-out (regression rule): tightening needs the inventory first.

## Checkpoints
1. **Video pop-out patch inventory.** For each D3 pop-out panel (timeline, properties, library, mixer, jobs, monitor-related) list every intent kind and patch path root it sends (Grep the panel components for `sendIntent`/`edit` paths). Done when: the table is in the report.
2. **Per-panel allowlist.** Extend `checkViewIntent` with per-panel path roots from the inventory (e.g. jobs: nothing; mixer: render audio mix paths; library: media/assignment; timeline/properties: what the inventory shows), op batches only where the inventory shows them. Done when: viewIntentPolicy tests cover allowed and refused paths per panel + harness: each D3 pop-out still edits (existing D3 checks pass) and an out-of-scope patch from it is refused.
3. **Pop-out meters design + review.** Write the relay design (frame shape, cap, rate <= 30 Hz, only to a view that asked, stops when the window closes/locks, protected/decoy unaffected) and get ONE senior-engineer (sonnet) review. Done when: decision + review in the report. If the review rejects it, keep the flat meters and the help text and record why.
4. **Meters in the mixer pop-out (only if approved).** Implement; help view-modes.md "The mixer in its own window" updated (remove "The level meters move only in the main window"). Done when: uiSync unit test for the frame validation/cap + harness: playing a clip moves the pop-out meter; closing the pop-out stops the relay.
5. **Docs.** docs/SECURITY.md and docs/PHASE-D-INTEGRATION.md list the `VIEW_PANEL_INVOKE` exception and the per-panel intent allowlist. Done when: both files updated; `npm run docs:map` clean.
6. Full npm test + build, report (journey status first), CODEX-LOG line; queue the UI review `3454c1-UIREVIEW-DAW-CARRY-5c.md` if CP4 changed what the mixer pop-out looks like.

Commit rule: one validated commit per checkpoint on develop, subject ends `(<agent>)`; STATE updated before every commit.

## Platform fit
Reuses: viewIntentPolicy, uiSync, workspaceWindows registry, existing video meters "wants" handshake. Registers: nothing new. Specialised: none. Tests: listed above. New shared pattern?: no.
