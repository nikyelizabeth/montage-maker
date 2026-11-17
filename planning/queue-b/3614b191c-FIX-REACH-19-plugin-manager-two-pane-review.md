Status: ready
Model: sonnet
Agents: cursor,claude
Id: FIX-REACH-19-plugin-manager-two-pane-review-2
Release: reachable sweep (next dev build)
Lane: B
Size: small
Depends: UIREVIEW-REACH-19-plugin-manager-two-pane
Owns: src/renderer/src/components/music/PluginBrowser.tsx, src/renderer/src/styles.css (plugin manager selectors only: .mu-plugins-*), planning/app/checks/reach-19-plugin-manager-two-pane.mjs, planning/app/shots/reach-19-*, planning/reports/FIX-REACH-19-plugin-manager-two-pane-review-2.md
Must-not-touch: native/, scripts/, baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the medium differences from planning/reports/UIREVIEW-REACH-19-plugin-manager-two-pane.md. Read that report first. Do not hide any feature.

## Checkpoints
1. Status column: show a short status chip only (Quarantined / OK / Disabled) in the row. Move the long message (scanner crashed..., exit code) to the selected-plugin detail and to the row `title`. Done when: harness reports >=7 rows fully visible with no row taller than ~56px at 1366x768, and the row-height check is asserted.
2. Selected-plugin detail: place it at the top of the side pane, or make it sticky, with Retry scan visible without scrolling. Done when: the shot shows the selected name, Status, and Retry scan, and the harness asserts that the button's bounding box is inside the dialog viewport.
3. Remove the horizontal scrollbars: `table-layout: fixed` with ellipsis on the list, and `overflow-wrap: anywhere` on the detail values. Done when: the harness asserts scrollWidth <= clientWidth for the list and side pane.
4. Left-align the Name cell to match its header. Change the summary to "N plug-ins · M problems", counting all rows. Done when: the shot shows both.
5. Seed at least 2 OK rows in the harness stub, if the scanner can produce them, so the OK/star styling is shown. If not possible, say so in the report.
6. Re-shoot mirage, light and hc at 1366x768 and Read them yourself. Write the difference table to planning/reports/FIX-REACH-19-plugin-manager-two-pane-review-2.md. Run typecheck, test/pluginHostingPanel.test.tsx and the harness check.

A new review `3614b191d-UIREVIEW-REACH-19-plugin-manager-two-pane.md` (Opus, Status: ready, Depends: this Id) must follow this fix.

## Manager decisions
Re-scan all / Favourites / Latency / CLAP stay dark (3614b192). Close footer kept. The Music Video studio host for the harness is acceptable while Music studio blanks (React #185).
