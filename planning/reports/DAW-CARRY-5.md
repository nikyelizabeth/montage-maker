# DAW-CARRY-5 report: detached music panels (partial, follow-up 3454b)

Agent: claude-opus
Result: partial
Date: 2026-11-09

## Journey status (first)
Music journey: no stage regressed. New in this task: a musician can move the Music mixer and the Piano roll into their own windows (Window menu), edit there, undo from the main window and dock back. Arrangement pop-out, shared selection across windows and music workspace presets are not done (3454b).

## What and why
Touched modules: shared (`viewIntentPolicy.ts` new, `workspace.ts`, `windowPlacement.ts`, `panelRegistry.ts`, `commands.ts`, `menuModel.ts`), main (`replicaRelay.ts`, `workspaceWindows.ts`), preload (`index.ts` onIntent type), renderer (`store/intents.ts`, `App.tsx`, `ViewApp.tsx`, `components/music/{Mixer,PianoRoll,LowerPanel,MusicWorkspace}.tsx`, `store/menuItems.ts`, `styles.css`). Contracts read: docs/MAP.md, src/main/README.md, src/renderer/README.md.

- CP1 `8369f03d` strict role allowlist: main tags each view `replica:intent` with the panel from its own window registry (`panelOfSender`, never from the payload). The editor parses the intent and runs `checkViewIntent(panel, intent)` before anything: music panels (arrangement, musicMixer, pianoRoll, transport) may only write `Project.music` (as a `music`-scoped history step) plus Undo/Redo, never op batches; Browser and unknown windows change nothing; video panels keep the D3 behaviour (tightening them is deferred, see below).
- CP2 `dfc495db` Music mixer in its own window: `musicMixer` VIEW_READY with a real ViewApp body (`MusicBody` reads the replicated `Project.music`; an uneditable section shows a note instead of a blank window). Command `window.popOutMusicMixer` (Window menu, Ctrl K, inventory, command map). The docked mixer place shows the shared `Detached` placeholder with Dock back. Record arm/inputs, recorder, metronome and tuner are hidden in a view (they need editor-only `audio:rec:*`/tuner IPC). The body fills the window (900x600 preferred size).
- CP3 `b65e7cab` Piano roll in its own window: `pianoRoll` added as a panel kind; ENABLED_FUTURE_KINDS = musicMixer, pianoRoll (other DAW kinds stay disabled). Command `window.popOutPianoRoll`. The MIDI Editor tab shows Dock back while detached. Freeze/Bounce and the Sampler (editor-only IPC, file pickers) are hidden in a view; the instrument picker (plain music edit) stays. The note grid grows with the window.
- Stale/authority: a pop-out edit is computed on the replica at its revision; the editor refuses any intent whose baseRev is not current (existing `isStale`) and the view resyncs. The view's own document serial is never trusted.
- Lock/decoy/path: lock already destroys all views (`closeViews()`); decoy never restores/writes layouts (`mayRestore`/`mayWrite`, existing tests). Pop-out titles are panel names only; the header shows the project name without path (pinned by `detachedParity` test and checked in both harness runs).

Codex decision (safest option): editor-only controls are hidden in pop-outs rather than shown disabled; music pop-outs are limited to the music section even though the D3 intent channel allows any path.

## Tests (real output)
- `npm run typecheck`: clean (after each checkpoint).
- Focused: CP1 42/42, CP2 60/60, CP3 93/93 (viewIntentPolicy, intents, oplayerStore, windows, uiSync, detachedParity, commands, uiReachability, musicAvailability, panelRegistry, windowPlacement, workspace, menuItems, shortcuts, studioNav, workspacePreset).
- Full suite (`node --import ./test/ts-hooks.mjs --test --test-reporter=dot --test-timeout=60000 --test-concurrency=8 test/*.test.ts test/*.test.tsx test/ui/*.test.ts`, same files as `npm test`): 1 failure, everything else passed (dot reporter, no total printed). The failure is pre-existing and not from this task:
  `✖ controls: the scan counts raw controls outside ui/ and the committed allowlist is not exceeded — src/renderer/src/components/music/RenderMixDialog.tsx: 6 raw controls, allowed 4` (test/ui/qaUi.test.ts:100). RenderMixDialog.tsx was last changed by baa62900 (DAW-D17 AIFF/FLAC/MP3 export), before this task; this task never touched it. Belongs with D17's follow-up (3459b) or the QA gate.
  Note: one earlier `npm test` run in the background was stopped by the 10-minute background limit before printing a summary; the foreground run above is the evidence.
- `npm run build`: ok (before the harness runs).

## In-app checks (planning/hw.ps1 check, isolated TEMP data)
- `carry5-music-popout.mjs` 11/11: Window menu item opens the pop-out; docked place says "shown in a separate window" + Dock back; 4 strips + master in the pop-out; no tools/arm; no path in title/header; mute in pop-out reaches the editor project; pop-out shows the editor result; editor Ctrl+Z reverts it; Dock back closes the window and restores the docked mixer.
- `carry5-piano-popout.mjs` 14/14: as above for the piano roll, plus Add note in the pop-out reaches the editor; a raw non-music intent (render.resolution) sent from the piano-roll window at the current revision is refused (`{ok:false, reason:'invalid'}`) and changes nothing, while a music intent (tempo) from the same window is accepted; two editor Undos revert both steps.
- `codex-music-visibility.mjs` 8/8 after updating two outdated expectations: musicMixer pop-out now allowed (this task); the saved folder track's folder-collapse and Hide buttons are live view-state controls added by MX-1c (8c3001f1), not dead controls.
- Screenshots: planning/app/shots/carry5-music-mixer-popout.png, carry5-editor-mixer-detached-1366.png, carry5-piano-popout.png, carry5-editor-piano-detached-1366.png (Read and checked; first mixer shot showed the body capped at ~170 px, fixed by the fill CSS and re-shot).
- Help: docs/help/music/view-modes.md "The mixer in its own window", docs/help/music/piano-roll.md "The piano roll in its own window" (images mixer-own-window.png, piano-roll-own-window.png from the harness shots). The old line "Detached piano-roll windows are unavailable" was removed.

## Untested / limits
Windows, one monitor only. Multi-monitor, display add/remove with a music pop-out open, restore at next start, saved presets containing music pop-outs, lock with MM_ENABLE_LOCK in the harness, screen readers, macOS/Linux: untested (shared pop-out rules and their unit tests apply). Level meters do not move in a pop-out (`audio:meters` is not delivered to views); stated in help.

## Not done (follow-up planning/queue/3454b-DAW-CARRY-5b-arrangement-popout-shared-selection-layouts.md)
- Arrangement pop-out: needs waveform peaks (`audio:playback:peaks`, editor-only, protected media) and file drop paths; design + senior-engineer review first.
- Shared music selection / Inspector across windows (selection is per window today; stated in help).
- Music Studio / Music Video presets with music pop-outs; restore/decoy/lock/display harness evidence.
- Deferred decisions: meters in pop-outs; tightening video panels' intent allowlist.
- The task's preset acceptance (MUSIC/VIDEO/COMBINED presets, Audio Editor, Plugin Browser) stays tracked; Plugin Browser/Audio Editor kinds remain disabled.
Original text saved: planning/roadmap/tasks/DAW-CARRY-5-original.md. UI review queued: planning/queue/34541-UIREVIEW-DAW-CARRY-5.md (runs before 3454b).

## Deviations
Commit subjects end `(claude-opus)` (agent name) instead of `(Codex)`. No review agent run: the allowlist is a narrowing of an existing channel, not new architecture; the Arrangement step that needs a new IPC read gets the senior-engineer review in 3454b.
