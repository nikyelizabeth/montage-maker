# FIX-NODE-comp-review

Agent: Claude
Result: done

## What / why
Fixes M1-M3 from `planning/reports/UIREVIEW-NODE-comp.md`.

- **M1** `LayersPanel.tsx` now passes `locked={!!layer?.locked}` (selected layer, same rule as LayerInspector) to `NodeCompPanel`. When locked: Add solid, Add merge, Enabled, Opacity, Blend, input selects and Remove node are disabled, Ctrl K node commands are not registered, and a neutral Notice (`nodecomp-locked`) says the node view is read-only. Back to layers stays enabled (it only drops the session draft).
- **M2** node-only Notice now also says preview and export still follow the layer stack until the graph fits again or the user chooses Back to layers.
- **M3** harness `planning/app/checks/nodecomp-ui.mjs` gained modes `unmapped` and `locked` (3rd arg) plus extra "actions in view" shots.

## Codex decision
A project-level lock cannot reach this panel: App renders the lock card instead of the montage view when `projectLock` is set (App.tsx ~3062). So `locked` is based on the selected layer only. Read-only opened projects still allow edits saved under another name, so they are not treated as locked.

## Tests (real output)
- `npm run typecheck`: clean.
- `npm run build`: ok (needed so the harness runs the new code).
- Required UI set (`qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`): tests 113, pass 113, fail 0.
- Harness `nodecomp-ui.mjs 1366x768`: ALL PASS (7 checks); `unmapped`: ALL PASS (2); `locked`: ALL PASS (2: notice shown, Add solid / Add merge / Remove node disabled).

## Shots (planning/app/shots/, 1366x768, all 7 themes unless noted)
- `nodecomp-unmapped-<theme>-1366x768.png` unmapped Notice
- `nodecomp-actions-{mirage,light,hc}-1366x768.png` node-only with Add solid, Add merge, Back to layers and node inspector in view
- `nodecomp-locked-<theme>-1366x768.png` locked, controls disabled + Notice
- `nodecomp-<theme>-1366x768.png` regenerated (node-only Notice with new wording)
Read: locked-light, actions-hc, unmapped-hc. All legible, no clipping of the Notices or buttons.

## Not done
L1 (help, stays with 3D-help-tutorials), L2-L4 optional, not done. Re-review already queued by the manager (queue-b/2150b21b); no queue file written.
