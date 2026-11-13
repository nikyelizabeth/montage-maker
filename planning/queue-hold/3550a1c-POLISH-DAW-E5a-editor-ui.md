# Task

Status: queued
Model: opus
Agents: claude-opus
Id: POLISH-DAW-E5a-editor-ui
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E5a-fix
Owns: src/renderer/src/styles.css (mixer scroller / mixer-only body rules only), src/renderer/src/components/music/pluginEditors.css, src/renderer/src/components/music/PluginSlotsDialog.tsx (Editor button only), src/renderer/src/components/music/PluginSlotSettings.tsx (slot menu editor entries only), src/renderer/src/store/plugins.ts (editorToggle / EDITOR_LIST_TIPS wording only), test/pluginEditorStore.test.ts, test/plugin*.test.tsx, docs/help/music/plugins.md (+ its images), planning/app/checks/uireview-daw-e5a.mjs, planning/app/shots/*, planning/reports/POLISH-DAW-E5a-editor-ui.md
Must-not-touch: native/**, src/main/pluginEditors.ts placement logic, relay/protocol (pluginEditorProtocol, protocol 16), IPC channel names and rules, plugineditors.json format, lock/shutdown order, src/shared/commands.ts ids, shared Dialog / tooltip components, any baseline, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginEditorStore.test.ts test/pluginEditors.test.ts + any test you change; full npm test + npm run build before the last commit (styles.css rule, manager 2026-11-10)

## Goal
Leftover polish from planning/reports/UIREVIEW-DAW-E5a-fix.md (verdict PASS, lows only). Review-loop cap: this file collects every remaining difference. Read that report's Table 1 and Table 2 first.

## Checkpoints
1. **P1 (L1) Arrange dock, half-cut Tools row.** At 1366x768 and 1366x768 @150 %, the "▸ Tools: recorder, metronome, tuner" row is cut at the mixer scroller's bottom edge above the Plugin editors list (harness: tools 610-627, scrollerBottom 617, `clipped:true`). Fix it in the shared mixer scroller (end on a row boundary, or move the Tools disclosure out of the scroller, or give it bottom padding so no row is half-visible when it rests). Done when: the uireview-daw-e5a "dock list on screen" row reports `clipped:false` (or null) at all three sizes, and dock-detached shots in mirage/light/hc show no half row.
2. **P2 (N1) Mix view, half-cut Add group / Add return.** With the list stacked under the mixer (FIX M3), the Add group / Add return buttons are cut in half at the list's top border at 1366x768 and @150 % (mix-view-mirage-1366, mix-view-hc-1366-150). This has the same root cause as P1. Done when: the mix-view shots at 1366x768 and @150 show those buttons whole (or fully scrolled out, not half), and the strips still fill the width.
3. **P3 (N2) One Dock explanation.** The toggle's title "Dock the plugin editor window (the plugin keeps running)" and the list's "Hide the window and keep it in this list; the plugin keeps running" describe the same action in two ways. Use one wording for both. Recommended: toggle title "Dock: hide the editor window and keep it in the Plugin editors list (the plugin keeps running)". Keep the word "Dock" (spec section 15). Done when: the store test pins the shared text and the harness tooltip rows match it.
4. **P4 (N3) Toggle accessibility.** The Editor button sets `aria-pressed` and also flips its aria-label between Show and Dock. Pick one pattern: a fixed label "MirageStubGain editor on Audio 1" + aria-pressed (recommended, a real toggle), with the title still describing the click action. Done when: a store/render test shows a constant aria-label across states with aria-pressed true/false, and the harness M2 rows still pass (update the expected label only).
5. **P5 (L6) Slot ⋯ menu.** While the editor is already shown, hide or disable "Show plugin editor" in the slot ⋯ menu (or rename it to "Bring plugin editor to front"). Likewise "Dock plugin editor" while docked and "Close plugin editor" while closed: disabled, not missing. Done when: the harness "slot menu has the editor entries" row shows the state-dependent enabled flags.
6. **P6 (N4) @150 editor width.** On a real 150 % Windows display (not renderer DPR emulation), check that a new editor's DIP bounds match the plugin's requested size (640x420 for the stub). Done when: the measured bounds are recorded in the report. If no real 150 % display is available, record "untested (hardware)". That is not a blocker.
7. **Evidence + help.** Re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e5a.mjs` (keep all rows; update expectations only for P1/P2/P4/P5). Read the before and after shots in mirage, light and hc plus one other theme at 1366x768, 1440x900 and @150. Update docs/help/music/plugins.md if the wording changes. Write the report, a CODEX-LOG line, STATE, and set Status done. No new UIREVIEW (review-loop cap). The manager signs off.

## Manager decisions (made by the reviewer, keep them)
- Verdict of UIREVIEW-DAW-E5a-fix: PASS. These are low items only, held for visual polish (review-loop cap, manager 2026-11-10 04:20).
- The word "Dock" stays (spec section 15). Only the explanation is unified.
- The Editor button stays a toggle (show ⇄ dock). Only its accessible name pattern changes.
- First placement / cascade logic (FIX M1) is not touched.
- The "Active: click to bypass" tooltip over Dry/wet belongs to the shared tooltip (UIREVIEW-DAW-E4a-fix N4, separate polish file). It is not part of this task.

## Platform fit
Reuses: shared Button / Badge / Section / ContextMenu, design tokens, the command registry. Registers: nothing new. Specialised: none. New shared pattern: no.

## Commit rule
"1.6.11 plugins: POLISH-DAW-E5a-editor-ui ... (claude-opus)" with the Co-Authored-By line. One commit per checkpoint. Update STATE before each.
