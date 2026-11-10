## STATE (updated 2026-11-10T14:05 by claude-opus)
Last commit: (this commit) 1.6.10 review: UIREVIEW-DAW-E2 Plugins dialog FAIL (5 medium), fix task 35201a queued (claude-opus)
Done: cp1 (all shots Read), cp2 (report, verdict FAIL), cp3 (35201a fix task queued)
Next action: none — task done; 35201a-FIX-DAW-E2-plugins-dialog-review runs next.
Failing: none (review harness: 2 harness-side FAILs in the themes check — synthetic Tab, Ctrl K typed into open dialog; re-checked Ctrl K in the many check 5/5)
Files in progress (uncommitted): none of mine (pre-existing dirty planning/ paths left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E2
Release: 1.6.10
Lane: A
Size: small
Depends: DAW-E2
Owns: planning/reports/UIREVIEW-DAW-E2.md, planning/reports/fidelity (review images only), planning/app/shots (review shots only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the new **Plugins** dialog (Music Studio / Music Video, Tools â€º Pluginsâ€¦), component `src/renderer/src/components/music/PluginBrowser.tsx` in the shared `UiDialog` (size L).
Targets: there is NO concept board for a Plugin Browser in planning/designs/concept/ (checked by the builder 2026-11-10). Review against docs/spec/ux-guidelines.md, the design system (docs/design-system/) and the neighbouring Audio device setup dialog (same layout classes `mu-audio*`), and the owner rules in planning/CURRENT-RULES.md.
Evidence: planning/app/shots/daw-e2-plugins-1280x800.png (Mirage theme) and docs/help/music/images/plugins-quarantine.png. Builder's check: `npm run harness:plugins` (needs `npm run build` and `npm run build:native`; isolated data; MM_TEST_PLUGIN_FOLDERS points the scan at a temp stub folder). Shoot the other themes (Studio, Hardware, Light, Gray, Pink, High contrast) at 1366x768 and 1440x900 by copying that check with a theme setting (all-themes gate, owner 2026-11-09 15:03).

UX check (owner philosophy 2026-11-08): duplicate controls; look-alike buttons with different behaviour; priority tier (Scan is primary; Add folder/Remove/Clear secondary); unclear labels ("Clear" on a quarantined row, "Ready" badge); help text in the layout (only the short empty-state line "No plugins listed yet. Press Scan." is shown); command registry/Ctrl K access (`music.pluginBrowser`, Tools menu, advanced tier); small-window usability (long folder paths, long reasons wrapping); keyboard/focus (SegmentedControl, table buttons); every state (scanning: Stop + progress, error notice, rebuilt-cache notice, empty, no match).

## Checkpoints
1. Read every app shot yourself (Read the images). Done when: the report lists each shot read.
2. Write planning/reports/UIREVIEW-DAW-E2.md: verdict PASS or FAIL, a difference/usability table (element | expected | app | difference | severity high/medium/low). Done when: the file exists with a verdict.
3. If any high or medium finding: write ONE fix task `planning/queue/35201a-FIX-DAW-E2-plugins-dialog-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/PluginBrowser.tsx, src/renderer/src/store/plugins.ts, src/renderer/src/styles.css (plugin dialog rules only), docs/help/music/plugins.md, docs/help/music/images/plugins-quarantine.png, planning/app/checks/daw-e2-plugins.mjs; Depends: UIREVIEW-DAW-E2) listing every finding with its done-when (re-shoot + Read the image). Review-loop cap (manager 2026-11-10 04:20): at most this one fix round; further polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f) with subject "1.6.10 review: UIREVIEW-DAW-E2 ... (<Agent>)".

## Manager decisions (made by the builder, DAW-E2)
- Dialog, not a docked panel: same pattern as Audio device setup; the `pluginBrowser` workspace window kind stays disabled until hosting (DAW-E3) gives it a reason to stay open.
- Advanced tier, Tools menu: plugin management is rare compared with arranging; it is also in Ctrl K.
- Quarantined files are rows in the same list (badge + reason + detail), filterable with "Quarantined", never hidden.
