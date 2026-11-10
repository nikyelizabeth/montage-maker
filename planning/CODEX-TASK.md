## STATE (updated 2026-11-10 by Claude)
Last commit: 6206cd0f FIX-port-lane-b-hunks-commands-headerlayout (Claude) (allowlist already fixed before this task)
Done: checkpoint 1 (rejected ids: none), checkpoint 2 (no ids to add), checkpoint 3 (report + log)
Next action: none; task closed as verification only
Failing: none (studioNav 13/13 pass, typecheck clean)
Files in progress (uncommitted): none

# Task

Status: done
Model: haiku
Agents: claude
Id: FIX-studioNav-music-command-allowlist
Release: 1.6.10
Lane: A
Size: small
Depends: none
Owns: test/studioNav.test.ts
Must-not-touch: src/shared/commands.ts (commands stay as registered), any other test

# Goal
Full `npm test` has one failure since the F15 registry tasks (8c946e4b UX-registry-music-track-actions, fb8e34ff UX-registry-music-transport, e1a3a51b UX-registry-music-transport-state):
`âœ– video commands are hidden in Music Studio and offered in Video and Combined â€” AssertionError: no DAW command is registered before it works (test/studioNav.test.ts:125)`.
The test's allow-list of `music.*` commands predates the new working registry commands (Music transport Back to start / Record / Loop in / Loop out, track mute / solo / arm, Add group / Add return). Found by UX-player-real-page (planning/reports/UX-player-real-page.md).

## Checkpoints
1. List every `music.*` / `daw.*` / `pianoRoll.*` id in `COMMANDS` that the assertion rejects. For each, confirm in the code that it runs a working handler (registered in the Music command bindings, e.g. src/renderer/src/store/musicTrackCommands.ts or the transport bindings); done when the list and the handler for each are in the report.
2. Add exactly those working ids to the test's allow-list (a named constant with a comment naming the F15 tasks). Never relax the rule itself (an unbacked DAW command must still fail). Done when `node --import ./test/ts-hooks.mjs --test test/studioNav.test.ts` passes and `npm run typecheck` is clean.
3. Commit (subject ends with the agent name), report planning/reports/FIX-studioNav-music-command-allowlist.md, CODEX-LOG line.

## Manager decisions
- Fix the test's allow-list, not the registry: the commands are real (F15).
