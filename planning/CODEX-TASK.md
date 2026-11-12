## STATE (updated 2026-11-11T22:20 by claude-opus)
Last commit: (this commit) 1.6.10 plugins: FIX-DAW-E2 …
Done: cp1, cp2, cp3, cp4, cp5, cp6, cp7, cp8
Next action: none — task done; report planning/reports/FIX-DAW-E2-plugins-dialog-review.md, polish held in queue-hold/35201a1.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty planning/ files and test/fixtures/ui-feature-inventory.json are not mine)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-DAW-E2-plugins-dialog-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E2
Owns: src/renderer/src/components/music/PluginBrowser.tsx, src/renderer/src/store/plugins.ts, src/renderer/src/styles.css (plugin dialog rules only), docs/help/music/plugins.md, docs/help/music/images/plugins-quarantine.png, planning/app/checks/daw-e2-plugins.mjs
Must-not-touch: src/main/, native/, src/shared/plugins/, test/ui/baselines, planning/reports/fidelity/SIGNOFF.md, plugin cache/encryption code
Tests: npm run typecheck; the test files covering PluginBrowser/plugins store if any; full `npm test` before the last commit (CSS change, manager rule 2026-11-10 00:50)

# Goal
Fix the medium findings of planning/reports/UIREVIEW-DAW-E2.md in the Plugins dialog (Tools â€º Pluginsâ€¦). Review-loop cap (manager 2026-11-10 04:20): this is the ONLY fix round â€” no new UIREVIEW after it; leftover polish goes to queue-hold.

## Platform fit
- Reuses: UiDialog, Button, Badge, SegmentedControl, SearchField, Notice/ErrorNotice, ProgressBar, `mu-audio*` layout, design tokens.
- Registers: nothing new (`music.pluginBrowser` stays as is).
- Specialised: plugin list scroll region only.
- New shared pattern?: no. If the SegmentedControl badge contrast (finding 5) must be fixed in the shared component, do it in the component's own CSS rule with tokens (not a one-off) and say so in the report.

## Checkpoints
1. Long list (finding 1, medium): the plugin table is its own scroll region (max-height from tokens/viewport, sticky header row); Search/Scan/filters above it and the "Plugin folders" section + Add folder + the dialog footer (Close) stay visible without scrolling the dialog; the dialog keeps one width (no 646 vs 760 px jump). Done when: a 40-file run at 1366x768 (copy planning/app/checks/uireview-daw-e2-many.mjs idea into daw-e2-plugins.mjs or a second size) measures the dialog with no own scrollbar, the table scroller `scrollHeight > clientHeight`, Search/Scan/Close/Add folder all inside the viewport, and you Read the shot.
2. Row action label (finding 2, medium): replace "Clear" with a label that says what happens (e.g. "Try again" â€” the file is read again at the next scan) and give each button an accessible name with the plugin file name (e.g. `aria-label="Try again: Crashes On Scan.vst3"`). Done when: harness reads the buttons' labels/aria-labels; help page uses the same word.
3. Truthful status (finding 3, medium): the badge for scanned plugins must not imply "ready to use" while hosting (DAW-E3) is not built â€” e.g. "Found" (or "Scanned") with tone neutral/ok. Done when: harness check updated (it currently looks for /Ready/) and help page matches.
4. Help screenshot (finding 4, medium): re-shoot docs/help/music/images/plugins-quarantine.png with no personal user name in any path (create the stub folder under a neutral path, e.g. `%PUBLIC%\Documents\MM Test VST3`, or another path without the Windows user name; never under the stable data folders) using `npm run help:shot`. Done when: you Read the new image and no user name appears; the help text does not claim the shown folder is the real standard folder.
5. Selected-segment count (finding 5, medium): the Quarantined count is readable when that segment is selected, in every theme. Done when: shots with the Quarantined filter selected in Mirage, Light and High contrast are Read and the count is clearly readable.
6. Low items, do if cheap: "Standard VST3 folder" on one line (wider right column or shorter "Standard"); quarantine detail ("exit code â€¦", "no answer within 30 s") as a muted second line or title instead of inline. Not in Owns (leave, note in report): command category "View" vs Tools menu (src/shared/commands.ts:131).
7. Keyboard (finding 10): verify real Tab order (Search â†’ Scan â†’ filters â†’ row actions â†’ Add folder â†’ Close) with CDP Input.dispatchKeyEvent (not synthetic DOM events) and focus rings visible. Done when: the order is printed by the harness.
8. All-themes: re-shoot the dialog with a quarantined list in Mirage, Studio, Hardware, Light, Gray, Pink, High contrast at 1366x768 (reuse planning/app/checks/uireview-daw-e2-themes.mjs logic) and Read at least Mirage, Light, HC. Done when: shots listed in the report.

Commit per checkpoint group, subject "1.6.10 plugins: FIX-DAW-E2 â€¦ (<Agent>)"; git add -f new planning files. Report planning/reports/FIX-DAW-E2-plugins-dialog-review.md with a before/after difference table.

## Manager decisions (made by the reviewer, UIREVIEW-DAW-E2)
- Keep the dialog (not a docked panel) and the Ã— + Close pair (shared UiDialog pattern, same as Audio device setup).
- Priority tiers are right as built: Scan primary, Add folder secondary, row actions ghost; do not promote others.
- Quarantined rows stay in the same list (never hidden); only the action label and the status wording change.
- No new UIREVIEW after this fix (review-loop cap); remaining polish â†’ queue-hold.
