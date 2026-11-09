# DAW-CARRY-5b report

Agent: claude-opus

## CP1 Arrangement pop-out: waveform peaks design

### Problem
The Arrangement lanes draw clip waveforms from `audio:playback:peaks` (main `audioPlaybackIpc.ts`). Views (`workspace` role) may invoke only `VIEW_INVOKE` (browser:*, appearance, VIEW_READ_INVOKE, `audio:transport`), so an Arrangement pop-out would get no waveforms.

### Options
- **A. Editor relays peaks over `ui:*`.** The editor already holds the peaks it fetched; it would push them to the pop-out on a new uiSync key. Costs: a large typed-array payload through the shared `ui:*` broadcast (reaches every view, incl. Browser/monitor windows, not only the arrangement window), a new cache/eviction protocol in the editor, and peaks of protected media would be sent to windows that never asked for them.
- **B. Panel-scoped read-only peaks invoke (chosen).** `audio:playback:peaks` becomes invokable by a `workspace` window **only when main's own registry says that window shows the `arrangement` panel** (`panelOfSender`, never what the window claims). Everything else about the handler is unchanged and already enforces the media rules:
  - `musicAudioService()` flag check (musicStudio off -> refused; it never starts the engine for peaks);
  - `checkMediaRef(ref)` (media-access contract: same check as the editor);
  - protected media: peaks come only from the encrypted store in the protected area's cache folder, sealed with the area key; a locked area throws "This item is in a locked protected folder." Nothing plaintext is written (audioPeaks.ts header). No new cache, no new disk path;
  - decoy session: `ipcGuard` `decoyAllows(channel)` still applies before the handler (unchanged).
  The returned data is int16 min/max pairs (the same the editor gets); it lives only in the pop-out renderer's memory.

### Implementation of B (owned files only)
- `src/main/windows.ts`: new `VIEW_PANEL_INVOKE: Record<channel, readonly PanelId[]>` = `{ 'audio:playback:peaks': ['arrangement'] }`. `mayInvoke(role, channel, panel?)`: for `workspace` only, a channel in `VIEW_PANEL_INVOKE` is allowed iff `panel` is listed; `monitor`/`player` never. `WindowRegistry.setPanelResolver(fn)`; `refusal()` passes `resolver(sender.id)` to `mayInvoke`. No resolver = null panel = refused (fail closed).
- `src/main/workspaceWindows.ts`: `registry.setPanelResolver(panelOfSender)` at init.
- `VIEW_INVOKE` itself is unchanged (pinned tests keep passing); `windows.test.ts` gains cases: arrangement workspace allowed, musicMixer/pianoRoll/timeline/browser workspace refused, monitor refused, no resolver refused.

### Drag-drop into the pop-out
File drop needs `pathForFile` + `audio:playback:import` (editor-only, reads arbitrary files). **Decision: stays editor-only; the drop target is hidden in the pop-out (`isViewWindow()`)**, like record arm. No main-validated drop path is added in this task.

### Review (senior-engineer, sonnet, 2026-11-09)
Verdict: **approve-with-changes**. Option B fits the protected-media contract (handler unchanged; encrypted per-area peaks store; locked area throws; no new disk path/cache).
- Blocker 1 (handler wiring + ref check): verified. `registerAudioPlaybackIpc(handle)` gets index.ts `handle`, which wraps `guardedHandle` (registry refusal, then decoy gate, then `isLocked()` refusal). `checkMediaRef` is sender-agnostic (same validation the editor gets; no project-scoped allow-list assumption).
- Blocker 2 (resolver ordering): done. `refusal()` runs role/topFrame/isAppUrl first and asks the resolver only for a `workspace` sender on a `VIEW_PANEL_INVOKE` channel, at call time (no caching).
- Rec 1-3 accepted as tests: closed window (resolver null) refused; extra Browser window (`browser`) refused; monitor/player/worker refused; sub-frame/foreign page refused before lookup; resolver not asked for other channels; decoy allowlist does not contain the channel. Section keys (`arrangement:x`) do not exist (`PANEL_SECTIONS.arrangement = []`).
- Rec 4 (lock): no change needed; lock closes views before keys drop.
- Rec 5 (memory): the pop-out uses the same ArrangementLanes peaks cache as the editor (checked in CP2).
- Rec 6 (docs/SECURITY.md, docs/PHASE-D-INTEGRATION.md exception note): **deferred** — those files are outside this task's `Owns`; listed under Follow-ups.

## CP2 Arrangement body
- `shared/workspace.ts`: `arrangement` in `VIEW_READY` and `ENABLED_FUTURE_KINDS`; `windowPlacement` ARRANGE_ORDER includes it.
- `ViewApp.tsx`: `ArrangementBody` (MusicBody + `Arrangement`); its playhead follows the editor transport (`useTransportState` -> `setMusicPlayhead` while playing); ruler clicks locate via `audio:transport` (view-allowed). Header gets Undo/Redo like the other music pop-outs.
- `Arrangement.tsx`: in a view, record arm is not rendered and the lanes are no drop target (`onDragOver` returns early, `onDrop` unset).
- `ArrangementLanes.tsx`: peaks cache capped at 96 sources, LRU (review rec 5; applies to editor and pop-out).
- `MusicWorkspace.tsx`: while detached, the arrangement slot is a slim `Detached` row ("The arrangement is shown in a separate window" + Dock back); split handle hidden. Music Video's combined lanes are unchanged (pop-outs are per studio).
- Command `window.popOutArrangement` (commands.ts, menuModel Window menu, App.tsx handler, menuItems APP_COMMAND_IDS), command map row, `npm run ui:inventory` regenerated (inventory complete), `npm run docs:map` regenerated.
- Help: docs/help/music/view-modes.md "The arrangement in its own window" + images/arrangement-own-window.png (real harness shot).
- Codex decision (scope): `App.tsx`, `store/menuItems.ts`, `docs/MAP.md`, `test/fixtures/ui-feature-inventory.json`, `planning/reports/UI-FEATURE-INVENTORY.md` are outside the Owns line but required by the checkpoint's own "command (Window menu, inventory, command map)"; edits are the one-line registrations the piano-roll pop-out also made.

Tests: `npm run typecheck` clean; focused (viewIntentPolicy, intents, uiSync, windows, detachedParity, workspace, workspacePreset, musicAvailability, uiReachability) 65/65.
Harness `planning/app/checks/carry5-arrangement-popout.mjs` (hw.ps1 check, after `npm run build`): **19/19 passed** — menu opens it; docked placeholder with Dock back; real arrangement with the clip and waveform; no record arm; no path in title/header; lanes fill the window (bottom band 0, lanes 315 of 420 px); `audio:playback:peaks` ok from the arrangement window (288000 frames); file dragover not accepted; ruler ArrowRight moved the playhead to 48000; Split (S) in the pop-out -> editor 2 clips, pop-out shows 2; non-music intent refused ("invalid"), resolution unchanged; peaks refused from the Music mixer pop-out ("This window is not allowed to do that."); editor Undo -> 1 clip, pop-out follows; Dock back closes the window and the docked arrangement returns.
Shots: planning/app/shots/carry5-arrangement-popout.png, carry5-editor-arrangement-detached-1366.png. First run showed the lanes not filling the window (168/420 px, empty band): fixed (`max-height: none` on the pop-out's `.arr-scroll`), re-shot and re-read.

### Board comparison (MainV3.png arrangement region vs carry5-arrangement-popout.png)
| element | board | app (pop-out) | status |
|---|---|---|---|
| track header R / M / S / FX | R M S FX + meter | M S + dB + height | R hidden by design (editor-only rec IPC); FX/meter are docked-arrangement gaps tracked by the music fidelity tasks, not pop-out specific |
| toolbar | "Tracks Height S M L Focus" | TRACKS Height S M L More | same component as docked; matches |
| overview + section ruler | overview strip + section blocks | overview strip + bar ruler | same as docked (sections drawn when the song has them) |
| waveform clips | coloured waveform clips | waveform clip, split pieces | matches |
| playhead | pink line | pink line + head | matches |
| linked video / chords / lyrics lanes | shown | not shown | Music Video/advanced lanes, not part of the Music Studio arrangement; out of scope |
| transport above | in main window | not in pop-out | by design (transport stays in the main window; separate Transport pop-out exists) |

## CP3 Shared music selection / Inspector
- `shared/uiSync.ts`: `musicSelection` (clips, track, optional midi {clipId, noteIds}) in `UiState`, view-writable; `parseMusicSelection` keeps ids only (non-empty strings <= 200 chars), caps 4096 clips / 20000 notes, drops unknown fields (no names/paths/note data cross).
- `store/musicSelection.ts`: router (view -> editor intent) + `applyRemoteMusicSelection` (no echo; equal selections are ignored) + `subscribeMusicSelection`.
- Editor `store/uiSync.ts` publishes the selection on every change (except back to the sender) and applies a view's validated intent; `store/viewUi.ts` applies the editor's patch and routes local changes.
- Help: piano-roll.md (replaces "Note selection is per window") and view-modes.md arrangement section.

Tests: typecheck clean; uiSync/viewIntentPolicy/intents 15/15 (new: musicSelection validation, caps, dropped fields, wiring).
Harness (after `npm run build`): `carry5-music-selection.mjs` **10/10** — pop-out starts with the editor's selection (0 notes), note selected in the piano-roll pop-out -> editor Inspector kind `midiNotes`, "1 selected", pitch 60; track selected in the editor -> pop-out "0 notes selected"; malformed intent (`clips: [42]`) changes nothing. `carry5-arrangement-popout.mjs` **20/20** (new: clip selected in the arrangement pop-out -> editor Inspector `audioClip`); regression `carry5-piano-popout.mjs` **19/19**.
Shots: carry5-selection-editor-inspector-1366.png, carry5-selection-piano-popout.png.

## CP4 Presets and restore
- Bug fixed: main `applyPreset` called `findPreset` without the music flag, so the Music built-ins the View menu offers (flag on) failed with "That layout no longer exists." It now passes `{ musicStudio: FLAGS.musicStudio }`.
- New built-in `builtin-music-dual` "Music Studio, two monitors" (requires musicStudio): the music mixer maximized on the other display; with one display it is placed automatically with the existing note. Codex decision: the existing "Music Studio" and "Music Video Production" built-ins stay all-docked (no surprise windows); the two-monitor variant is a separate opt-in entry. Music Video gets no music pop-out preset (music pop-outs are Music Studio commands).
- Bug fixed (restore): `projectLoaded(open)` counted only a file or video media as content, so a music-only song never got its remembered pop-outs back. It now also counts music clips (audio or MIDI). An empty new song still opens fully docked.
- Codex decision (scope): `App.tsx` again (one line in the project-load hook) — outside Owns but required by CP4's restore acceptance.
- Help: view-modes.md "Layouts with music windows".

Tests: typecheck clean; workspacePreset/workspace/detachedParity 27/27 (new: two-monitor preset offered only with the flag and resolved onto the other display / automatic with a note; custom layout with mixer + piano roll + arrangement round-trips capture -> storage -> resolve; disabled kind dropped; main passes the flag).
Harness `carry5-music-layouts.mjs` **12/12** — mixer + piano pop-outs open; layout saved with both; Dock all; apply -> both reopen at identical bounds; "Music Studio" built-in applies (ok) and docks; "Music Studio, two monitors" applies and opens the mixer with the one-display note; after closing the main window and restarting, the song is back and both music windows reopen. Harness note: a process-wide graceful taskkill closes the pop-outs before the editor (each docks itself), so the check closes the main window instead, as a user does.
Lock/decoy: restore and layout writes keep the shared `mayRestore`/`mayWrite` rules (unit-tested in workspace.test "restore and write rules: decoy, locked, setting, project"); the lock harness is CP5.

## CP5 Lock / decoy / display
No product change needed; evidence only.
- Harness `carry5-music-lock.mjs` (MM_ENABLE_LOCK=1, isolated data) **12/12**: Arrangement, Music mixer and Piano roll pop-outs open; titles "Montage Mirage", headers "<Panel> — Untitled • Unsaved" (no path); PIN + decoy PIN set; lock closes all three; decoy unlock -> decoy session, no window restored (`workspace:state` refused by the decoy gate), `workspace:popOut('arrangement')` refused in the decoy; real PIN -> real session; a music pop-out opens again and the next lock closes it. Shot: carry5-music-locked-1366.png.
- `test/workspace.test.ts` new case: remembered mixer / piano roll / arrangement windows on a removed second display come back inside the remaining display (clampBounds) at least MIN_SIZE: 11/11.
- Untested (no hardware): a physical second monitor and a live display change; macOS / Linux.

### CP1 result
`src/main/windows.ts` `VIEW_PANEL_INVOKE` + `mayInvoke(role, channel, panel)` + `WindowRegistry.setPanelResolver`; `src/main/workspaceWindows.ts` sets `panelOfSender` as the resolver. `npm run typecheck` clean; `test/windows.test.ts` 16/16 (2 new).
