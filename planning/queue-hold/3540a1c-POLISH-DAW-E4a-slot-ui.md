# Task

Status: queued
Model: opus
Agents: claude-opus
Id: POLISH-DAW-E4a-slot-ui
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E4a-fix
Owns: src/renderer/src/components/music/PluginSlotsDialog.tsx, src/renderer/src/components/music/PluginSlotSettings.tsx, src/renderer/src/styles.css (plugin slot rules only), test/pluginSlotPanels.test.tsx, docs/help/music/plugins.md, planning/reports/POLISH-DAW-E4a-slot-ui.md, planning/app/shots/uireview-daw-e4a-*
Must-not-touch: shared Dialog / Tooltip / Section components unless the manager approves (see N3/N4), slot data / project format, plugin host, native/, planning/app/checks/uireview-daw-e4a.mjs (run it, do not change it), any baseline, stable install and its data

# Goal
Visual polish v5 for the plugin slot settings UI (Music Studio "Plugins on <track>" dialog). These are the low differences left after the review-loop cap (UIREVIEW-DAW-E4a-fix, verdict PASS, 0 high / 0 medium). Source: planning/reports/UIREVIEW-DAW-E4a-fix.md, Table 2.

## Checkpoints
1. N1 dimmed Dry/wet readable in Light and High contrast. A not-processing slot's Dry/wet (label + value) is pale grey on white in Light and is also dimmed in HC. Keep the "not processing" cue, but reach >= 4.5:1 for the label/value text in every theme (e.g. dim only the slider track/thumb, or use a muted-text token instead of opacity; HC keeps full contrast). Done when: relink-light-1366 and states-top-hc-1366 re-shot show readable "Dry/wet" / "100 %" on the missing slot, and pluginSlotPanels.test.tsx still asserts the not-processing state.
2. N2 one way to close a slot panel. The panel header is the shared collapsible `Section`; collapsing it leaves a "▸ …" stub and does not return focus. Use a non-collapsible heading for these panels (shared non-collapsible section/heading variant if one exists; otherwise a plain heading with tokens), so Cancel is the only way to close. Done when: the panel title is no longer a button (jsdom test), the shots show no ▾ caret, and Cancel still returns focus to ⋯.
3. N3 (shared Dialog, with L6): with a panel open at 1920x1080 the dialog grows past the viewport, jumps up and scrolls with its title. Do NOT patch only this dialog. Either the shared Dialog keeps title/footer fixed and scrolls only the body (a design-system change that needs a manager OK, all dialogs re-shot), or the manager records "accepted" in the report. Done when: a manager decision is recorded in the report, or the shared fix lands with its own shots.
4. N4 tooltip overlap: the focused first bypass toggle's tooltip "Active: click to bypass" covers the first slot's Dry/wet label. Prefer the shared tooltip placement rule (above when room). Same rule as N3: no screen-only patch without a manager OK. Done when: states-top-mirage-1366 re-shot shows no overlap, or a manager decision is recorded.
5. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e4a.mjs` (must stay 40/40), read the shots in all 7 themes, typecheck + focused tests, help page if the look changed. Commit, report, CODEX-LOG line, Status done.

## Manager decisions (keep them)
- No board exists for the slot dialog; PluginsV1 status language; the layout stays the existing slot row.
- Damaged / newer slots stay unchanged and not editable (no Remove, no actions).
- Relink candidates stay as spec section 10 says.
- L6 / N3 (dialog scrolling) belong to the shared Dialog.
- Row buttons and slot menu keep "Apply saved settings" / "Discard old settings"; only Ctrl K says "plugin".
- Missing / unreadable chips are crossed out with ⚠; other-version chips get an amber dot.
- Review-loop cap: this is polish from queue-hold. No further UIREVIEW round is queued for it unless the manager asks.

## Platform fit
Reuses: shared Notice / Button / Section (or its non-collapsible variant) / design tokens. Registers: nothing. Specialised: none. New shared pattern: only if N3/N4 are fixed in the shared Dialog/Tooltip (manager approval).
