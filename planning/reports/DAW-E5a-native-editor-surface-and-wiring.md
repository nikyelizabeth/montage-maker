# DAW-E5a: native plugin editor surface and wiring

Agent: claude-opus
Result: done

## Journey
Music Studio: insert a VST3 effect, open its own editor window, dock/show it, quit, reopen the song: the editor comes back where it was. Locking closes every plugin window first. No journey stage regressed (full npm test, test:native green).

## Commits
- cp1 c75b5732 native host editor (JUCE GUI in mm-plugin-host, EditorMailbox MMED v1, tool window, PMv2, no focus steal)
- cp2 52840a7d service relay (protocol 16 `pluginEditor` request/event; close-and-wait before every host stop; crash = closed/host-ended)
- cp3 04599993 main wiring (storage `plugineditors`, serviceEditorSurface, createEditorController, IPC `plugin:editor:*` editor-only, lock/shutdown order)
- cp4 b05b253d renderer UI (Editor button, slot menu entries, Plugin editors dock list, 3 registry commands)
- cp5 (this commit) in-app check, restore fix, help, spec note, pins

## cp5
- **Fix found by the in-app check** (`src/main/pluginEditors.ts`): on relaunch the first slot sync of the reopened song could arrive before the window named the project, so `restorePending` was set after the sync and never consumed, and editors did not come back. `enterProject()` now tries to restore at once and again on every sync (at most 5 tries) until an editor came back; `leaveProject()` keeps the current section (it is what the service runs). New unit test covers both orders and a slot that is not running yet.
- **In-app check** `planning/app/checks/daw-e5a-plugin-editor.mjs` via `hw.ps1 check` (isolated MM_DATA, temp work folder, test stub VST3): `daw-e5a-plugin-editor: 28/28 passed`. (a) Editor button opens the native window titled "MirageStubGain - Audio 1" (mm-plugin-host owns it, sandboxed host); dock list shows plugin, track, Dock, Close; Dock parks (same host pid, plugin keeps running), Show reopens; graceful quit writes `plugineditors.json` `{version 1, projects {<hash>: [{key, detached, bounds}]}}` with no names/paths; relaunch restores the editor at the saved place (300,220, host-reported rect agrees). The native drag itself cannot be done by the harness, so the saved place was set in the file before relaunch; host move reports are covered by mm-plugin-host-test. (b) PIN set, editor open, lock: no mm-plugin-host window left, app answers.
- Observation: right after the graceful quit, `tasklist` still listed one mm-plugin-host with only its hidden "JUCEWindow" (different pid from the editor's host); no editor window. After the lock later in the run `tasklist` listed no mm-plugin-host at all. Not a failure (likely a host still shutting down with the service); noted for the review.
- **Screenshots**: planning/app/shots/daw-e5a-slot-editor-open-1366x768.png, daw-e5a-dock-list-1366x768.png, daw-e5a-dock-list-parked-1366x768.png, daw-e5a-locked-1366x768.png (page shots; the native window is outside the page). Help images: docs/help/music/images/plugins-editor-button.png, plugins-editor-list.png.
- **Help**: docs/help/music/plugins.md "Plug-in editor windows" (open, dock list, Dock/Show/Close, saved per song, lock, crash, no-editor text, shortcuts do not reach a plugin window, generic title for protected songs, sandbox limit) + Ctrl K commands in Shortcuts.
- **Spec**: section 15 as-built note for cp2-cp5.
- **Pins (deviation: outside Owns, required by cp4's commands)**: test/fixtures/shortcut-snapshot.json (+3 rows, no keys, no menu) and test/studioNav.test.ts allow-list (+3 ids), same as DAW-E4a2 did for its commands.

## Tests (real output)
- typecheck: ok
- pluginEditors 21/21 (+1 new restore-order test)
- shortcutSnapshot + studioNav 14/14 (after pin update; first full run failed exactly these 2)
- full npm test (dot reporter, same files/flags as `npm test`): exit 0, no failed tests
- test:native via hw.ps1: tests 100, pass 98, fail 0, skipped 2
- npm run build: ok; docs:map regenerated (was stale, 1 line)

## Manual / not tested
- Multi-monitor unplug with an editor open: manual user check (unit tests cover the re-fit; this PC run had one display).
- Real third-party plugin editors (incl. ones that may not draw inside the LPAC sandbox): only with MM_REAL_PLUGIN_TESTS=1 when the manager schedules it.

## Follow-ups
- UI review queued: planning/queue/3550a1-UIREVIEW-DAW-E5a.md.

## Stale re-promotion 2026-11-20 (Agent: claude-opus)
The runner promoted this task again. All five checkpoints are on develop: cp1 c75b5732b (native host editor), cp2 52840a7de (service relay), cp3 04599993f (main wiring), cp4 b05b253d1 (renderer UI), cp5 207faf90d (in-app check 28/28, help). UIREVIEW (41b6395ac, FAIL 3 medium), fix round (5e9586b54, e231b3f6b, fda156875) and re-review PASS 0 high 0 medium (d5a15db1f) are done; low polish items are in queue-hold/3550a1c. Re-run now: `node --import ./test/ts-hooks.mjs --test test/pluginEditors.test.ts test/windows.test.ts test/workspace.test.ts test/pluginEditorProtocol.test.ts test/pluginEditorStore.test.ts` -> tests 58, pass 58, fail 0. No code changed, no follow-up queued. Result: done.

Dirty tree on entry (not committed by me): many tracked planning/ files (planning/app/checks/*.mjs, planning/app/shots/*.png, deleted planning/ALERT-A-stray-renderer-music-folder.md, ...). Left untouched.
