## STATE (updated 2026-11-09 by claude-opus)
Last commit: e26316fa (CP5); final CP6+CP7 commit follows this edit
Done: CP6 (meters stay flat + video allowlist deferred, recorded; follow-up 3454c); CP7 (typecheck clean, full suite 3051/3053 with only the pre-existing qaUi RenderMixDialog failure, build OK, help pages present, report, UI review 3454b1 queued); CP1 (design option B + senior-engineer approve-with-changes; windows.ts VIEW_PANEL_INVOKE, workspaceWindows resolver; windows.test 16/16); CP2 (Arrangement pop-out body, command, placeholder, help; harness carry5-arrangement-popout 19/19); CP3 (uiSync musicSelection; uiSync tests; carry5-music-selection 10/10, arrangement 20/20, piano 19/19); CP4 (music built-in fix + two-monitor preset, music content counts for restore; tests 27/27; carry5-music-layouts 12/12); CP5 (carry5-music-lock 12/12; workspace.test removed-display case 11/11)
Next action: none — task done; next are 3454b1 (UI review) and 3454c (meters relay + video allowlist).
Failing: none (pre-existing full-suite failure qaUi RenderMixDialog raw controls)
Files in progress (uncommitted): none of mine (pre-existing dirty planning/* shots and queue deletions left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-CARRY-5b
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: large
Depends: DAW-CARRY-5
Owns: src/renderer/src/ViewApp.tsx, src/renderer/src/components/music/*, src/renderer/src/store/{viewUi,uiSync,musicSelection,musicTransport,intents}.ts, src/shared/{workspace,viewIntentPolicy,uiSync,workspacePreset,windowPlacement,panelRegistry,commands,menuModel}.ts, src/main/{workspaceWindows,replicaRelay,windows}.ts, src/preload/index.ts, src/renderer/src/styles.css, test/*.test.ts (related), docs/help/music/*, docs/spec/2026-11-03-ui-command-map.md, planning/app/checks/carry5*.mjs, planning/reports/DAW-CARRY-5b.md
Must-not-touch: native/, audio callback code, project format/migrations, encryption/keyring, release scripts, stable checkout
Tests: npm run typecheck; test/viewIntentPolicy.test.ts, test/intents.test.ts, test/uiSync.test.ts, test/windows.test.ts, test/detachedParity.test.ts, test/workspace.test.ts, test/workspacePreset.test.ts, test/musicAvailability.test.ts, test/uiReachability.test.ts; full npm test + build at the last checkpoint; planning/hw.ps1 check for carry5 harness checks
Output: 85b9bba8, aec07c2e, 5c1bc04d, a5c3b3a0, e26316fa, + final report commit

## Goal
Finish DAW-CARRY-5 (original text: planning/roadmap/tasks/DAW-CARRY-5-original.md; all of its acceptance stays). DAW-CARRY-5 delivered: per-panel intent allowlist (8369f03d), Music mixer pop-out (dfc495db), Piano roll pop-out (b65e7cab). Remaining: Arrangement pop-out, shared music selection/Inspector across windows, Music Studio/Music Video presets with music pop-outs, layout restore/display evidence, and the deferred items below.

## Manager decisions (already made in DAW-CARRY-5, keep them)
- Pop-out edits go through the existing replica intents only. Main tags each `replica:intent` with the panel from its own registry (`panelOfSender`); the editor runs `shared/viewIntentPolicy.checkViewIntent` before anything: music panels (arrangement, musicMixer, pianoRoll, transport) write only `Project.music` as a `music`-scoped step + Undo/Redo, never op batches; Browser/unknown windows nothing; video panels unchanged (D3 behaviour).
- Editor-only audio IPC stays closed to views (`VIEW_INVOKE` = audio:transport only). Controls that need it (record arm/inputs, metronome, tuner, freeze/bounce, sampler file pickers) are hidden in pop-outs via `isViewWindow()`, not shown disabled.
- A detached music panel's docked place shows the shared `Detached` placeholder with Dock back (one instance at a time).
- ENABLED_FUTURE_KINDS = musicMixer, pianoRoll. Do not enable a kind without a real body.
- Stale edits: the editor refuses an intent whose baseRev is not its current revision (existing `isStale`); the view resyncs. That is the authoritative document/clip rejection for pop-outs (the view's own document serial is never trusted).

## Checkpoints
1. **Arrangement pop-out design + review.** Waveforms need `audio:playback:peaks` (editor-only today; peaks of protected media). Write the design (options: editor relays peaks for the pop-out over `ui:*`; or a view-safe read-only peaks invoke that main re-checks for protected media and never caches plaintext) and get ONE `senior-engineer` (sonnet) review before code. Also decide: drag-drop of files into the pop-out (`pathForFile`, `importAudioRefs`) stays editor-only (hide drop target) unless the review approves a main-validated path. Done when: decision + review recorded in the report.
2. **Arrangement body.** VIEW_READY + ViewApp `MusicBody` case; record arm hidden in view; window.popOutArrangement command (Window menu, inventory, command map); docked Detached placeholder in MusicWorkspace; playhead follows the editor transport (TransportBar/transport state already reaches views). Done when: harness `carry5-arrangement-popout.mjs` opens it from the menu, moves/splits a clip there, the editor project changes, editor Undo reverts it, Dock back restores; non-music intent refused; screenshot Read and compared with MainV3.png arrangement region.
3. **Shared music selection / Inspector.** Add a `musicSelection` key to `shared/uiSync` (validated: ids only, capped) so selecting clips/notes in a pop-out selects them in the editor's Inspector and back. Done when: uiSync unit test for the key's validation + harness: select a note in the piano-roll pop-out -> editor Inspector shows that note.
4. **Presets and restore.** Music Studio and Music Video built-in presets (workspacePreset, currently hidden until musicStudio) may include music pop-outs; save a custom layout with the mixer + piano roll detached, dock all, apply it -> both reopen at their bounds; Remember pop-outs restores them at next start (not in decoy/locked). Done when: workspacePreset test + harness restart check.
5. **Lock / decoy / display.** Harness with MM_ENABLE_LOCK=1: lock closes every music pop-out, nothing restores in a decoy session, titles/headers never carry a path; display-removed reclamp for a music pop-out via the existing clampBounds test. Multi-monitor/physical display change and macOS/Linux are "untested" unless hardware exists.
6. **Deferred decisions to settle (record in report):** level meters in pop-outs (`audio:meters` is not delivered to views; mixer meters stay flat there â€” either relay a capped meter frame through `ui:*` or keep the help text); tightening the video panels' intent allowlist (timeline/properties/library/mixer/jobs) without breaking D3 pop-outs.
7. Full npm test + build, help pages updated (docs/help/music/view-modes.md "The mixer in its own window", piano-roll.md "The piano roll in its own window"), report with journey status first, CODEX-LOG line.

Commit rule: one validated commit per checkpoint on develop, subject ends `(claude-opus)`; STATE updated before every commit.

## Platform fit
Reuses: workspaceWindows/popOut, ViewApp, viewReplica intents, uiSync, Detached/PopOut components, command registry, workspacePreset. Registers: window.popOutArrangement command (Window menu, Ctrl K). Specialised: music bodies hide editor-only audio controls. Tests: listed above. New shared pattern?: no (allowlist module already added in DAW-CARRY-5).
