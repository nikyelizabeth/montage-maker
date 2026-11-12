# UIREVIEW-DAW-E2 — Plugins dialog (Tools › Plugins…)

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 5 medium, 5 low) → one fix task queued: `planning/queue/35201a-FIX-DAW-E2-plugins-dialog-review.md` (review-loop cap: this is the only fix round; no further UIREVIEW queued).

Screen: `src/renderer/src/components/music/PluginBrowser.tsx` in the shared `UiDialog` (Music Studio, `music.pluginBrowser`). No concept board exists; reviewed against docs/spec/ux-guidelines.md, the design system, the neighbouring Audio device setup dialog (`mu-audio*`) and the owner rules in CURRENT-RULES.md. I did not build this screen. No product code changed.

## Evidence (every image below was Read by me)
Builder shots:
- planning/app/shots/daw-e2-plugins-1280x800.png
- docs/help/music/images/plugins-quarantine.png (identical to the above)

Review shots (new review-only checks `planning/app/checks/uireview-daw-e2-themes.mjs` and `uireview-daw-e2-many.mjs`, run via `planning/hw.ps1 check`, isolated data, `MM_TEST_PLUGIN_FOLDERS` = temp stub folder + a long nested folder holding the hanging stub; existing `out/` build and native scanner):
- uireview-daw-e2-empty-1366x768.png (empty state)
- uireview-daw-e2-scanning-1366x768.png (Stop + spinner + progress "3 of 4 plugin files")
- uireview-daw-e2-mirage-1366x768.png, -light-1366x768.png, -hc-1366x768.png, -gray-1366x768.png, -hardware-1366x768.png
- uireview-daw-e2-pink-1440x900.png, -studio-1440x900.png
- uireview-daw-e2-ctrlk-1366x768.png (Ctrl K "plugins" → "Plugins…  View")
- uireview-daw-e2-many-top-1366x768.png, -many-bottom-1366x768.png (40 rows)
- Also shot, not individually Read (same layout, measured by the check instead): studio/hardware/light/gray/hc at the other size, mirage-1440x900, quarantined-*, nomatch-*. The quarantined filter state was seen in the first run's Ctrl K shot (search field + Quarantined selected).

Check output (verbatim summaries):
- themes check: `21/23 passed`. Every theme at both sizes: `"inside":true,"scrollH":false,"clipped":[]`, dialog 760x595, buttons ≥ 32 px high. The two FAILs were my harness, not the product: the synthetic Tab walk does not move focus (`"Search plugins fv=true"` x14 → keyboard order untested), and my Ctrl K step typed into the dialog's own search field (the dialog was still open).
- many check: `5/5 passed` — `Ctrl K lists the Plugins command ["Plugins…View", …]`, choosing it opens the dialog, 40 quarantined rows listed, dialog stays inside (`top 32, bottom 736 of 768`) but `"scrollers":[]` — no inner scroll region: the dialog itself scrolls (see finding 1).

## Differences / usability
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Long plugin list (40 rows, 1366x768) | List scrolls inside a bounded region; Search/Scan/filters and the Close footer stay put; folder section reachable (guidelines: dialogs keep primary action + close visible) | Whole dialog body scrolls (scrollbar on the dialog); Close footer, "Plugin folders" and "Add folder…" sit below 40+ rows; Search/Scan scroll away. Dialog also narrows to 646 px (760 px with 4 rows) so names wrap ("Library Item / 01.vst3") | Real users have 100+ VST3s: folders + Close become hard to reach, width jumps between states | **medium** |
| 2 | "Clear" on quarantined rows | Label says what happens; accessible name identifies the row | Ghost "Clear"; meaning only in a hover title ("Read this file again at the next scan"); 40 identical accessible names "Clear" | Reads like "delete"/"remove from list"; screen-reader users cannot tell rows apart | **medium** |
| 3 | "Ready" badge | Truthful state (owner: never imply a feature that isn't there) | Green "Ready" on scanned plugins, but plugins cannot be loaded until DAW-E3 hosting | Implies "ready to use" | **medium** |
| 4 | Help image plugins-quarantine.png | Neutral, truthful content | Shows `C:\Users\nickh\AppData\Local\Temp\mm-e2-vst3-DymAiG` (owner's Windows user name) labelled "Standard VST3 folder" | Personal user name in shipped docs; temp folder presented as the standard folder | **medium** |
| 5 | Selected "Quarantined" segment count badge | Count readable in selected state, every theme | Count ("3") is faint accent-on-accent when the segment is selected (first run's Ctrl K shot, Mirage) | Contrast failure in selected state | **medium** |
| 6 | "Standard VST3 folder" note | One line | Wraps to two lines at every size/theme (narrow right column) | Cramped column | low |
| 7 | Quarantine detail "(exit code 0xC0000005)", "(no answer within 30 s)" | Technical detail secondary | Inline after the reason; wraps the row to 2-3 lines | Visual noise; could be a tooltip/second line | low |
| 8 | Command category | Matches its menu (Tools) | Ctrl K shows group "View" (`src/shared/commands.ts:131`) while the menu row puts it under Tools | Inconsistent grouping (commands.ts is outside the fix task's Owns → listed there as optional/out of scope) | low |
| 9 | Ghost "Clear" in High contrast | Visible button affordance | No border on ghost buttons in HC while secondary buttons have one | Consistent with ghost kind elsewhere; acceptable | low |
| 10 | Keyboard order | Search → Scan → filters → row actions → Add folder → Close | Search gets focus + visible ring on open; full Tab order untested (synthetic Tab) | untested | low |

Passes (no finding): dialog inside the window in every theme and both sizes; no clipped text; Scan is the only primary (accent) button, Add folder secondary, row actions ghost — matches the priority tiers; scanning state shows Stop + spinner on Scan + progress bar + "n of m plugin files"; empty state is the single short line "No plugins listed yet. Press Scan."; no extra help paragraphs; × + Close is the shared UiDialog pattern (same as Audio device setup), not a duplicate control; all seven themes readable (badge colours adapt: Light uses darker amber/green); Ctrl K finds "Plugins…" and opens the dialog; long folder paths wrap instead of overflowing; quarantined rows are listed with reason (never hidden).

## Follow-up
- `planning/queue/35201a-FIX-DAW-E2-plugins-dialog-review.md` — findings 1-7 (8 optional, out of Owns).

## Deviations
- Added two review-only harness scripts under planning/app/checks/ (the task said "copy that check with a theme setting"); no product code, tests, baselines or SIGNOFF touched.
- Real Tab order not verified (synthetic key events do not move focus) — included as a done-when in the fix task.
