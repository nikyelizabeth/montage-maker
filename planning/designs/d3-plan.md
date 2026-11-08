# D3 plan: detachable workspaces, panel monitors, window lifecycle (draft for senior review)

Spec §14–§16. Integration hazards 1, 2, 4, 6, 7. Profiles constraint: no global state outside the data folder; single-instance lock per data folder (already: `requestSingleInstanceLock`, skipped only when `MONTAGE_USER_DATA` is set for tests).

## 1. Architecture

### Authority: one "editor" renderer, other windows are views
Today the project, undo history (`store/project.ts`: `past`, immer patches), autosave (`App.tsx` debounced `session:set`), `activePreview`, Thumb cache and lock handlers all live in the main window's renderer. Moving the model into the main process would mean rewriting the store, undo and every `edit()` caller. Rejected as too large and risky.

Chosen: **the main window's renderer stays the single authoritative editor.** Main process is a broker:
- **Replication, editor → views.** The editor publishes the project as immer patches (the store already produces `patches`/`inverse` per `edit`) plus a full snapshot on window open, project switch and any history clear. Views apply patches to a read replica of the same store module (versioned: every message carries `rev`; a gap triggers a snapshot request). Playhead, selection, playback state, `activePreview` and lock state travel the same channel as small "shared UI state" messages.
- **Edits, view → editor.** A detached window never mutates its replica directly. It sends an *intent* `{label, patches, baseRev, coalesce?}` (same shape `edit()` already builds) to main, which forwards to the editor. The editor applies it through its own `edit()` (one undo history, one autosave writer); if `baseRev` is stale and the patch paths no longer apply, the intent is rejected and the view re-syncs from a snapshot. Undo/redo from any window is an intent `undo`/`redo` executed by the editor.
- **Autosave/file writes** only ever happen from the editor renderer (`session:set`, `project:save`); main additionally rejects `session:set`/`project:flushed`/save IPCs whose sender is not the registered editor webContents. This removes hazard 6 (second `session:set`).
- **If the editor closes, the app ends** (see §3): detached windows are owned children of the main window and close with it. No editor hand-over (out of scope).

### Window registry and event fan-out (hazard 1)
New `main/windows.ts`:
- `AppWindow {id, role: 'editor'|'workspace'|'monitor'|'worker', panel?, win}`; a `Map<webContentsId, AppWindow>`. `role 'worker'` = text worker (hidden, existing).
- `broadcast(channel, ...args)` replaces the 31 `win.webContents.send` sites in `main/index.ts`; `sendEditor(...)` for editor-only messages (`project:flush`, `project:loaded`). Each channel is classified in a table: editor-only / all windows / views-only. Default for new channels = editor-only (fails closed).
- `parentFor()` for dialogs: the focused app window, else the editor.
- `onProxyReady` becomes a multi-listener `Set` (hazard 1); the one listener in index.ts broadcasts.

### IPC sender validation (hazard 2; prepares D4)
- `handle()` wraps every channel: `e.sender` must be in the registry and `e.senderFrame` must be its top-level frame with an app URL (`file://…/renderer/index.html` or `ELECTRON_RENDERER_URL` origin); otherwise throw. Applied also to the raw `ipcMain.handle` calls (`security:setPrimary` etc.) and `ipcMain.on` listeners — convert them all to the checked wrapper; a unit test enumerates registered channels and fails if any is registered unwrapped.
- Per-role allow-list: editor = all channels; workspace views = a declared subset (library/jobs reads and actions, preview events, intents, lock); monitor = read-only subset (media/proxy URLs, shared state, lock). Mutating channels (`session:*`, `project:save*`, security setters) are editor-only. Denied role → error, logged at debug only.
- Registry membership is by creation in `windows.ts` only; `webContents` created by anything else (e.g. `window.open`, D4 browser views) is never registered, and `setWindowOpenHandler` denies all, `will-navigate` is blocked off the app URL on every app window. Remote browser pages (D4) get no preload and their own partition, so they can never reach `handle()`.

### Multi-window state in main (hazard 4)
- `setPlaybackActive`: replace the boolean with a **set of window ids that report playing** (`playbackBy(windowId, on)`); `playing = set.size > 0`. A window that closes or crashes removes itself (`closed`/`render-process-gone`), so no stuck "playing". Same in the sender-validated `library:playing` handler (id from `e.sender`).
- `setWanted`: per-window sets keyed by window id; the queue keeps background items wanted by the **union**; a window closing drops its set. `proxies.ts` API becomes `setWanted(ownerId, paths)`.
- `flushed`: `flushWindow()` targets the editor only (it owns autosave), keeps one resolver; views never answer. Add: if the editor is gone, resolve immediately.
- `project:flush` stays editor-only; views get `project:locking` (blank immediately).

## 2. Window manager

### Detach / re-dock
- UI: a "Pop out" button in each workspace panel header (Library, Preview, Timeline, Properties, Mixer, Jobs; Browser later with D4) and "Dock back" in the detached window. Quick mode shows none.
- A workspace window loads the same renderer bundle with `?view=<panel>`; `App.tsx` boots in *view mode*: no autosave, no session load, no lock-on-minimize timers of its own, no `window.api` mutation calls except through intents/allow-listed channels. The docked panel in the editor shows a "Shown in a separate window — Dock back" placeholder.
- Layout persistence: `windows.json` in the data folder (never in the user's profile or Documents): per workspace `{panel, bounds, maximized, display id}`; saved on move/resize (debounced), restored at start only when the setting "Remember pop-outs" holds and the project is open. Not written while locked; contains no project names.
- Multi-monitor: on restore and on `screen` `display-removed`/`display-metrics-changed`, bounds are clamped onto the nearest visible work area (`screen.getDisplayMatching`); minimum sizes per role. Windows are created with `parent: editor` only on Windows where this does not force them to stay on top of the other apps (use plain owner via `parent` for z-order with main, tested).
- "Dock all" and "Reset workspace" in the app menu/settings: close every non-editor window, clear `windows.json`.
- Closing rules: closing a workspace window = dock back (nothing deleted, no edits discarded because the editor holds all state); closing the editor closes everything and quits.

### Panel monitors (spec §15)
- One monitor window per panel id (stable panel identity `scene`+`panel` ids, not index); open from the panel context menu, "Monitor" button. Max 64 panels in a project, but **at most 4 monitors open at once** (setting, hard cap 8) — opening more offers closing one.
- A monitor renders from the shared replica using the existing preview engine in a *single-panel* draw mode, labelled "Panel content" or "Crop of final composition" (the label is chosen by an explicit toggle; the crop mode runs the full composition draw clipped to the panel rect so effects are included).
- Playhead/playback: follows shared UI state from the editor; the editor owns the clock (`requestVideoFrameCallback` clock stays in the editor's preview). Monitors seek their own `<video>` elements to editor time at a capped rate (≤30 fps, paused when hidden/minimised/occluded via `win.on('hide'|'minimize')` and `document.visibilityState`).
- **Audio**: monitors are always muted; only the editor's engine produces sound (no duplicate/volume multiplication). Test asserts monitors never create an `AudioContext`/unmuted element.
- Resources: decode only sources that appear in that panel; use proxies when present; reduced preview quality option (scale factor 0.5/0.25) applies to monitors only. Inactive state when the panel is removed ("Panel no longer in the montage") and auto-reactivates if undo brings it back. Closing never removes the panel.

## 3. Lifecycle and security

- **Lock** (`lock()`/`lockProjects`): broadcast `security:changed`/`library:locked`/`project:locked` to all registered windows; every view and monitor renders a content-free locked screen *before* keys drop, clears Thumb caches and `activePreview`, pauses and unloads `<video>` (`src=''`) and reports `playing=false`. Main also drops all `playbackBy` entries and clears every window's `wanted` set on lock. Lock button present on workspace windows and monitors (§619).
- **Decoy / project close / auto-close**: on project close/switch/auto-lock the editor broadcasts `project:closed`; main closes all monitors and workspace windows (spec §708) and deletes `windows.json` layout entries for that project (layout is saved with project-free keys, so a decoy session never restores real project windows; restore is skipped when the unlock was a decoy credential).
- **Lock on minimize**: today attached to `win` only. Keep editor-only; for workspace windows minimize does not lock (editor behaviour is the rule). `session-end` is registered on every registry window and calls `shutDown()`.
- **Shutdown (hazard 7)**: `window-all-closed` already waits for *all* windows (text worker included), so extra windows would keep keys alive after the editor closes. Fix: on editor `close`, `closeAllAppWindows()` runs first (destroy workspaces, monitors, worker), then the normal `shutDown()` path. `render-process-gone` of the editor → same. Test: with a detached window open, closing the editor leaves no live webContents and `keyring` locked.
- **Detached crash**: `render-process-gone`/`unresponsive` on a view removes it from the registry and playback/wanted sets; the panel docks back (placeholder replaced). Editor crash → app shuts down (keys dropped) with last autosave on disk.
- **Sleep/resume**: `powerMonitor 'suspend'` → pause playback in all windows; `'resume'` → re-sync snapshot to every view (rev check) and re-clamp bounds.
- **Monitor disconnect**: handled by clamp above.
- **Single instance per data folder**: unchanged; `second-instance` focuses the editor and forwards the project arg to the editor only. The tests' `MONTAGE_USER_DATA` bypass stays; add a per-data-folder lock file only with profiles (out of scope).
- **Hidden-window cost**: hidden/minimised views throttle (`backgroundThrottling` default, plus explicit `webContents.setFrameRate(1)`/pause message); the text worker keeps its current close-on-idle behaviour.
- **Jobs**: no job logic moves; jobs live in main already. Duplicate jobs prevented because job-creating channels are editor-or-Jobs-view and are idempotent by id; `jobs:changed` is broadcast.
- **Remote pages (D4)**: not part of D3; D3 only guarantees the registry, `setWindowOpenHandler(deny)` and sender check they will rely on.

## 4. Tasks (each testable, committable)

1. **D3.1 Window registry + sender validation + fan-out.** `main/windows.ts`; all 31 `win.send` sites to `broadcast/sendEditor` with the channel table; `handle()`/raw ipc wrapped; `setWindowOpenHandler`/`will-navigate`; multi-listener `onProxyReady`. No new UI. Tests: pure registry/channel-table logic; "every channel registered through the wrapper" test; sender-rejection unit test with fake events. In-app: app still starts, lock/unlock works.
2. **D3.2 Multi-window main state + lifecycle.** `playbackBy`, `setWanted(owner,…)`, flush editor-only, close-all-on-editor-close, `session-end` on all windows, suspend/resume hooks. Tests: playback-set and wanted-union logic (pure), shutdown ordering with fake windows. In-app: open/close, lock still stops preparation.
3. **D3.3 State replication + intents + view mode.** Patch publisher in the editor, replica module + `rev`, intent handler through `edit()`, view-mode bootstrap in `App.tsx` (no autosave), undo/redo intents. Tests: rev/gap/snapshot logic, stale-intent rejection, intent applies with one undo step (extend existing store tests). In-app: one test pop-out (Timeline) edit round trip.
4. **D3.4 Workspace pop-out UI + layout persistence.** Pop out / Dock back, placeholders, `windows.json`, off-screen clamp, Dock all / Reset workspace, lock on all windows, project-close closing. Tests: bounds clamp (pure), layout file with decoy rule. In-app: pop out each panel, lock, close editor.
5. **D3.5 Panel monitors.** Monitor window + single-panel draw mode + labels + muted + frame cap + cap on count + inactive state. Tests: panel identity resolution, cap logic, no-audio assertion where testable. In-app: monitor follows playhead, edit, panel removal, undo, lock. Then stage-end `qa-engineer`.

## 5. Risks and out of scope
Risks: replica drift (mitigated by `rev`+snapshot); drag-edit latency over IPC (view→editor→views; coalesced intents, transient drag state kept local in the view and committed on pointer-up); video-frame sync cost for many monitors (caps); the text-script `draw.ts` assuming one preview instance; Windows owner-window z-order quirks.
Out of scope: moving the model to main, editor hand-over, remote browser windows (D4), profiles, per-monitor audio, off-screen/GPU shared decoding, macOS/Linux behaviour.

## 6. Senior review (senior-engineer, once) and revisions

Verdict: proceed with changes. Editor-authoritative design confirmed sound.

### Blockers: all accepted; they override the sections above where they differ
1. **Intents vs `edit()`.** Views compute patches on their replica without `settle()`/`settlePicks()`. The editor applies them as `edit(label, d => applyPatches(d, patches))` so `settle` runs there, and **replicas receive the editor's final patches, not the forwarded intent** (avoids drift of `arrangement.generatedFrom`/`recipeHash`). An intent whose `baseRev` is not the current rev is rejected and the view re-syncs from a snapshot (no disjoint-path heuristics). Coalesce keys travel with the intent. Views never send intents during a drag; they commit on pointer-up.
2. **Non-patch history events.** `record:false` edits, `clearHistory()`, undo/redo `move()` and project load all publish through one hook on every `emit({project})`, as a patch with `rev+1` or a snapshot. Shared state also carries `undoLabel`/`canUndo`/`canRedo`. Large patches fall back to a snapshot above a size threshold.
3. **Fail-closed IPC.** Role is resolved from the main-process registry, never from `?view=`. The registry is filled before `loadURL`. Check `e.senderFrame === e.sender.mainFrame`. Wrap every `ipcMain.*` in `src/main` (index.ts, render.ts, scan.ts, textRender.ts); the test greps `ipcMain.` across `src/main`. The `worker` (text renderer) role gets an explicit minimal allow-list (it is unrestricted today). Role allow-lists land in D3.1.
4. **Lock ordering without acks.** Broadcast `locked`, destroy all non-editor windows (workspaces and monitors), then drop keys. No waiting on renderers (a hung view must not block locking). Also destroy a view on `render-process-gone`/`unresponsive`. This replaces "views blank themselves"; unloading `<video>` is not relied on.

### Recommendations
- Accepted: drag rule and coalesce keys; `undoLabel`/`canUndo` in shared state; snapshot threshold; never `edit()` on a view.
- Accepted: **monitors on protected media**: monitors use proxies/URLs the editor supplies (the editor is the single source of staged URLs); in strict mode, or when only plaintext staging would do, monitors of protected media are disabled with an explanation. Decided before D3.5 starts.
- Accepted: decoy: `windows.json` is neither written nor restored in a decoy session; layout is held in memory and written only on clean unlocked exit.
- Accepted: `flushed` also resolves on the editor's `render-process-gone` and keeps its timeout.
- Accepted with a prototype: `parent: editor` z-order/taskbar behaviour is prototyped first in D3.4 and the choice (owner vs independent top-level windows) made there.
- Accepted: on `powerMonitor 'suspend'` also run lock-on-suspend if that setting exists (verify in D3.2). D3.2 test confirms the lock path clears per-owner `wanted` sets and `playbackBy`.

### Revised task breakdown (6 tasks; replaces section 4)
1. **D3.1** Shutdown fix first (close all app windows when the editor closes, `session-end` on all windows), registry, sender validation with role allow-lists incl. `worker`, fan-out table, `setWindowOpenHandler`/`will-navigate`, multi-listener `onProxyReady`.
2. **D3.2** `playbackBy`, per-owner `setWanted`, editor-only flush with crash resolve, lock path (broadcast, destroy views, keys), suspend/resume.
3. **D3.3a** Publisher/replica/`rev` protocol, snapshots and tests; no UI.
4. **D3.3b** View-mode bootstrap, intents, undo/redo intents, Timeline round trip.
5. **D3.4** Pop-out UI, placeholders, layout persistence (in memory plus clean exit), clamp, Dock all/Reset, project-close closing, z-order prototype.
6. **D3.5** Panel monitors (after the protected-media decision), then `qa-engineer` at stage end.
