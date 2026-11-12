## STATE (updated 2026-11-12T09:30 by claude-opus)
Last commit: (this commit) FIX-DAW-E5a-review cp1 M1 first placement
Done: cp1 (code + tests); cp2-cp4 code + store tests written, uncommitted
Next action: commit cp2-cp4 renderer changes, then cp5 harness runs (uireview-daw-e5a.mjs extended for toggle + cascade, daw-e5a-plugin-editor.mjs), shots, help, report.
Failing: none
Files in progress (uncommitted): src/renderer/src/store/plugins.ts, src/renderer/src/components/music/PluginSlotsDialog.tsx, PluginEditorsList.tsx, pluginEditors.css, test/pluginEditorStore.test.ts

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-DAW-E5a-review
Release: 1.6.11
Lane: A
Size: medium
Depends: UIREVIEW-DAW-E5a
Owns: src/main/pluginEditors.ts (first placement only), src/main/index.ts (editor controller deps wiring only: anchor rect of the main window), test/pluginEditors.test.ts, src/renderer/src/components/music/PluginSlotsDialog.tsx (Editor button only), src/renderer/src/components/music/PluginEditorsList.tsx, src/renderer/src/components/music/pluginEditors.css, src/renderer/src/components/music/MusicWorkspace.tsx (placement of PluginEditorsList in the mixer-only layout only), src/renderer/src/store/plugins.ts (EDITOR_REFUSAL wording, editor command no-op notice only), test/pluginEditorStore.test.ts, test/plugin*.test.tsx, docs/help/music/plugins.md (+ its images), planning/app/checks/uireview-daw-e5a.mjs, planning/app/checks/daw-e5a-plugin-editor.mjs, planning/app/shots/*, planning/reports/FIX-DAW-E5a-review.md, planning/reports/UI-FEATURE-INVENTORY.md
Must-not-touch: native/**, the relay/protocol (pluginEditorProtocol, protocol 16), IPC channel names and rules, plugineditors.json format, lock/shutdown order, src/shared/commands.ts ids, shared Dialog / tooltip components, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginEditors.test.ts test/pluginEditorStore.test.ts + any test you change; full npm test + npm run build before the last commit (CSS rule, manager 2026-11-10)

## Goal
Fix the medium findings of planning/reports/UIREVIEW-DAW-E5a.md (read its Table 1 first) in the plugin editor UI from DAW-E5a, plus the cheap lows. Saved placement, security and the lock path stay as they are.

## Checkpoints
1. **M1: first placement near the app.** When a slot has no saved place, the editor opens on the display of the main app window, inside that display's workArea: at the app window's content top-left + 80,80 (clamped into the workArea). Each further newly opened editor without a saved place cascades +32,+32 from the last one, wrapping back when it would leave the workArea. Saved places are restored unchanged (existing re-fit rules). Implementation: the controller gets an injected `anchor(): Rect | null` (main window bounds, DIP) next to `areas()`. No IPC change. Done when: unit tests in test/pluginEditors.test.ts show (a) an app window on the second display gives an editor on that display, (b) two new editors cascade and stay inside the workArea, (c) the saved place still wins. The harness line "native editor placed inside the work area" shows bounds near the app window (screenX/Y + 80).
2. **M2: Editor button is a real toggle.** While the slot's editor is shown (detached), the button stays selected (`aria-pressed=true`) and a click **docks** it. Title: "Dock the plugin editor window (the plugin keeps running)". While docked or closed, a click shows it. Title: "Show the plugin editor window". The aria-label follows the action ("Dock â€¦ editor on â€¦" / "Show â€¦ editor on â€¦"). Disabled with its reason when not running, as today. Done when: a render/store test covers both states, and the harness clicks the button twice (shown, then parked).
3. **M3: Mix view list under the mixer.** In the mixer-only layout (`MusicWorkspace.tsx:276`), PluginEditorsList sits **below** the mixer (column), full width, same compact section as in the Arrange dock. It is never a full-height side column. Done when: mix-view shots (mirage/light/hc at 1366x768, 1440x900 and 1366x768 @150 %) show the strips at full width and the list as one row under them.
4. **Lows (cheap, same files).** L1: the Arrange dock at 1366x768 must not show a half-cut "Tools" row above the list. Give the list section its own border and spacing, or let the mixer scroller end on a row boundary. If it is not cheap, note it. L2: tooltips on the list buttons: Dock "Hide the window and keep it in this list; the plugin keeps running", Show "Show the plugin editor window", Close "Close the window; the plugin keeps running". Keep the word "Dock" (spec section 15). L3: refusal `not-running` â†’ "The plugin is not running, so its editor cannot open. Play the song, then try again." L4: Ctrl K "Show plugin editor" with no target sets a notice (shared toast or the store's notice): "Open a track's Plugins dialog and pick a plugin first." No silent no-op. L5: one spacing token between plugin name and track in both layouts. Done when: the store test pins L3/L4 text and the shots show L1/L2/L5.
5. **Evidence + help.** Re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e5a.mjs` (extend it for the toggle click and the cascade; keep its existing rows) and `planning/app/checks/daw-e5a-plugin-editor.mjs` (must stay 28/28 or better). Read before/after images for every changed element in mirage, light and hc at 1366x768, plus one other theme, 1440x900 and @150 %. Write a before/after table in the report. Update docs/help/music/plugins.md text (toggle, first placement) and its images via `npm run help:shot`. Report, CODEX-LOG line, STATE, Status done. The re-review `planning/queue/3550a1b-UIREVIEW-DAW-E5a-fix.md` is already queued. Do not write another one.

## Manager decisions (made by the reviewer, keep them)
- No board exists for these controls. Layout follows the existing slot row and music dock.
- The word "Dock" stays (spec section 15). It gets a tooltip, not a rename.
- The Editor button becomes a toggle (show â‡„ dock), as in other DAWs. The â‹¯ menu and the list keep Show / Dock / Close as separate entries.
- First placement = the app window's display, near the app, cascading. Restoring a saved place keeps priority. Multi-monitor unplug and re-fit rules are unchanged.
- The tooltip covering Dry/wet (E4a-fix N4) belongs to the shared tooltip and is not part of this task.
- The review harness `planning/app/checks/uireview-daw-e5a.mjs` is review tooling. The fix may extend it.

## Platform fit
Reuses: shared Button / Badge / Section / ListRow, the command registry, design tokens, the controller's injected display areas. Registers: nothing new. Specialised: none. New shared pattern: no.

## Commit rule
"1.6.11 plugins: FIX-DAW-E5a-review ... (claude-opus)" with the Co-Authored-By line. One commit per checkpoint. Update STATE before each.
