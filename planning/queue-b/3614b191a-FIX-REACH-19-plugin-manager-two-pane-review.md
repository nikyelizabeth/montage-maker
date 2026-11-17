Status: ready
Model: sonnet
Id: FIX-REACH-19-plugin-manager-two-pane-review
Release: reachable sweep (next dev build)
Lane: B
Size: small
Depends: UIREVIEW-REACH-19-plugin-manager-two-pane
Owns: the Plugins dialog component + its CSS (find via Grep "Run plugins"), planning/app/checks/reach-19-plugin-manager-two-pane.mjs, planning/app/shots/reach-19-*, docs/help/music/images/plugins-two-pane-mirage.png
Must-not-touch: native/, preload, main IPC, SIGNOFF.md, baselines

# Goal
Fix the medium findings of planning/reports/UIREVIEW-REACH-19-plugin-manager-two-pane.md.

## Checkpoints
1. Folder paths in the right pane: one line with ellipsis + full path in title/tooltip (no mid-word breaks); rebalance pane widths so the list gets the room and the right pane fits paths. Done when the shot shows single-line paths at 1366x768 in mirage/light/hc.
2. Harness seeds a populated list (>=8 rows incl. one quarantined/crashed, one selected) through the existing test seam (no fake product data) and shoots mirage/light/hc at 1366x768. Done when the shots show rows, status, Problems count, selected details with Retry scan.
3. (low, optional) Move "Run plugins" mode selector out of the main list header (right pane or behind its "i"); keep command and test ids.
4. typecheck + test/pluginHostingPanel.test.tsx + the harness pass. Commit `(Claude)`/agent name. Then queue/keep review `3614b191b-UIREVIEW-REACH-19-plugin-manager-two-pane.md` (Status: ready, Model opus).

## Manager decisions
Re-scan all stays disabled, Favourites/Latency/CLAP stay dark (follow-up 3614b192); Close footer kept.
