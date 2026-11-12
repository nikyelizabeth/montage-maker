## STATE (updated 2026-11-12T10:30 by claude-opus)
Last commit: (this commit) 1.6.11 plugins: DAW-E5a cp4 renderer UI (cp1 = c75b5732, cp2 = 52840a7d, cp3 = 04599993)
Done: cp1 (native editor), cp2 (protocol 16 service relay), cp3 (storage 'plugineditors', serviceEditorSurface, createEditorController in src/main/pluginEditors.ts, relay hosts/pluginName/editor + events, audioPlaybackIpc setPluginEditorHooks/pluginEditorRelay, index.ts IPC plugin:editor:open|park|close|list|project, onViewsClosed -> closeAll, save before closeViews at shutdown/linger, display events, DELIVERY plugins:editors editor-only, preload plugins.editor*)
Done also: cp4 (store/plugins.ts editor state + usePluginEditorCommands + useEditorProject, slot row Editor button + menu entries, PluginEditorsList in the music dock, 3 registry commands, command map row, inventory regenerated).
Next action: cp5 in-app checks (isolated MM_DATA harness: stub editor show/detach/quit/relaunch restored; lock with editor open -> no plugin window, no crash), screenshots, help docs/help/music/plugins.md editors section, full npm test + test:native + build, report + CODEX-REPORT + CODEX-LOG, Status done.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty paths not mine: package.json, package-lock.json, planning/CURRENT-RULES.md, planning/roadmap/RELEASE-MAP.md, planning/app/shots/daw-e3b-*.png, Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-E5a-native-editor-surface-and-wiring
Release: 1.6.11
Lane: A
Size: large
Depends: DAW-E3a2-service-integration-effect-inserts (3530a), DAW-E5 cp1 (pure logic + broker, this task's parent 3550)
Owns: native/audio-service/src/PluginHost.cpp, native/audio-service/src/PluginHostSupervisor.h, native/audio-service/src/PluginHandoff.h (editor control only), native/audio-service/src/Main.cpp (editor relay only), native/audio-service/test/*, native/audio-service/CMakeLists.txt (mm_plugin_host GUI modules + stub editor only), src/shared/audioProtocol.ts (editor messages only), src/shared/plugins/editorWindows.ts, src/main/pluginEditors.ts, src/main/storage.ts (APP_FILES 'plugineditors' only), src/main/index.ts (editor broker wiring only), src/main/audio*.ts (editor relay only), src/preload (plugin editor bridge only), src/renderer/src/components/music/* (editor button + dock list only), src/renderer/src/store/plugins.ts, src/shared/commands.ts (editor commands only), docs/help/music/plugins.md, docs/spec/2026-11-05-plugin-host-design.md, test/pluginEditors.test.ts, test/plugin*.test.ts, test/native/plugin*.test.ts
Must-not-touch: VIEW_INVOKE / VIEW_PANEL_INVOKE / PLAYER_INVOKE in src/main/windows.ts (no plugin channel may be added), windows.json format (src/shared/workspace.ts parseLayout), audio callback DSP, recording path, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginEditors.test.ts test/windows.test.ts test/workspace.test.ts test/native/pluginHostNative.test.ts + new tests; full npm test + npm run test:native + npm run build before the last commit

## Goal
Finish DAW-E5 (parent 3550, done in part). Built and tested in 3550: design section 15 of docs/spec/2026-11-05-plugin-host-design.md (senior-engineer reviewed, findings accepted there), `src/shared/plugins/editorWindows.ts` (keys `pluginEditor:master:<slot>` / `pluginEditor:t.<track>:<slot>`, registry, per-project `plugineditors.json`, monitor recovery, safe titles) and `src/main/pluginEditors.ts` (`PluginEditorBroker` with an injected `EditorSurface`; `UNAVAILABLE_SURFACE` until the host can show editors), `test/pluginEditors.test.ts` 15/15. Left: the native editor in the host, the service relay, main wiring, IPC, dock list UI, in-app checks, help.

## Checkpoints
1. Native host editor: link juce_audio_processors + juce_gui_basics for mm_plugin_host (not headless), move processing to a second thread, JUCE message loop on the main thread; editor window = top-level tool window (not in taskbar/Alt-Tab, no focus steal on restore), per-monitor DPI v2, DIP<->physical conversion documented, resize via the plugin's constraints, fixed-size reported. Commands from the service over a bounded, versioned control channel: editorShow{bounds,title} / editorMove / editorHide / editorClose; events editorBounds / editorClosed / editorUnavailable{reason}. Give the stub gain VST3 (test only) a minimal editor. Done when: a native test shows, moves, hides and closes the stub editor, a malformed command is refused without crashing, and processing continues (stub output exact) while the editor opens/closes.
2. Service relay: Main.cpp relays editor commands/events per slot; on lock the service destroys editor windows BEFORE killing the host (design section 12); host death emits editorClosed from the service. Done when: native test proves the lock order and the death event.
3. Main wiring: `plugineditors` added to storage APP_FILES (encrypted with the profile, converted on encryption on/off); a real `EditorSurface` over the service relay; broker created in index.ts: `save()` before `closeViews()` at shutdown and project close, `closeAll()` from the `onViewsClosed` hook and every lock/logout path (locked set first), `displaysChanged()` from workspaceWindows' display events, `restore()` on project open with `slotView` hostable, `slotsChanged()` on setPluginSlots. IPC `plugin:editor:open|park|close|list` via guardedHandle, editor role only (mayInvoke default), `musicStudio` gate, key validated with parseEditorKey. Done when: unit tests for the IPC validation and wiring order pass, and the existing test pinning that no plugin channel is in a view allowlist still passes.
4. UI (behind musicStudio, shared components + command registry: "Show plugin editor", "Dock plugin editor", "Close plugin editor"): editor button on each plugin slot; "Plugin editors" list in the music dock (plugin, track, Show, Close); truthful refusal text when the host has no editor. Done when: store tests pass and the list is reachable from the insert strip.
5. In-app checks (isolated MM_DATA, test instance): (a) open the stub editor, detach it, quit, relaunch: restored at the saved place; (b) lock the profile with an editor open: editor gone, no plugin window visible, no crash. Screenshots in planning/app/shots/. Multi-monitor unplug = manual user check (report it). Help page docs/help/music/plugins.md (editors, docking = parked list, shortcuts do not reach a plugin window). Report, CODEX-LOG line, STATE, Status done. UI review 3550a1 is queued.

## Manager decisions (made by the builder in DAW-E5, keep them)
- The editor is a native top-level window owned by mm-plugin-host, never parented into an Electron window (cross-integrity parenting refused by Windows; plugin could draw over app content). Renderer never gets HWND/handle/pid.
- "Docked" = parked: native window hidden, editor listed in the dock; "detached" = window shown. Closing/parking never unloads the plugin or touches audio.
- Placement file `plugineditors.json` per profile, grouped by project record id (no names/paths), caps 64 editors/project and 32 projects; never written for protected or unknown-protection projects, decoy or locked sessions. `windows.json` unchanged and never accepts pluginEditor entries.
- `closeAll()` never writes; callers save first. Host-reported rects are untrusted (finite, bounded, clamped to work areas).
- Titles carry names only for a known-unprotected project outside decoy/locked; control/bidi stripped, 120 chars.
- App shortcuts do not reach a plugin editor window (documented limit, no key forwarding).
- LPAC-sandboxed hosts may not show plugin GUIs: if 3530b has not landed, test with the stub elevated to Trusted (confirmed warning) and say so in help.
- Commit rule: "1.6.11 plugins: DAW-E5a ... (claude-opus)" with Co-Authored-By line.

## Platform fit
Reuses: UI13 placement (clampBounds, display re-fit, mayWrite/mayRestore), C10 role allowlists (unchanged), insert strip, command registry, dock list components. Registers: three editor commands, slot context-menu entry. Specialised: native editor surface (host-owned). New shared pattern: no.
