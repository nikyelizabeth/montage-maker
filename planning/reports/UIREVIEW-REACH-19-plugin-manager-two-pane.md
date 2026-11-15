# UIREVIEW — REACH-19 Plugins two-pane manager
Agent: claude
Result: done
Verdict: **FAIL** (2 medium, 3 low). One fix task queued; new review required after it.

Reviewed (images read): PluginsV1.png, reach-19-plugin-manager-two-pane-{mirage,light,hc}-1366x768.png, builder report. No product code changed.

## Differences (board vs app)
| # | element | board | app | severity |
|---|---|---|---|---|
| 1 | Evidence state | populated list: stars, Name/Maker/Category/Format/Status, red crashed row | all 3 shots show the EMPTY state ("No scan yet", "No plugins listed yet"). Rows, selection highlight, status dots, Problems filter and the selected-plugin Retry scan pane are not visible in any shot; harness 11/11 cannot be judged by eye | **medium** |
| 2 | Folder paths in right pane | single-line paths, truncated if needed | paths wrap into 3 lines each ("C:\Program / Files\Common / Files\VST3") and break mid-word ("Progra / ms"); pane is cramped, list pane has ~50% dead width | **medium** |
| 3 | Column headers / format badge / maker / category | present | not verifiable (no rows shown) — see #1 | (part of #1) |
| 4 | Re-scan all | enabled | disabled, with a small "i" under it (and another "i" beside Run plugins). Look-alike disabled primary beside the live one; acceptable per builder decision but two bare "i" buttons are unlabeled clutter | low |
| 5 | Run plugins (Each alone / Per track / Shared) | not on board | segmented control sits between filters and list, same visual weight as filters; Secondary/Advanced tier, better in the right pane or behind the "i" | low |
| 6 | Top bar title / Done | "Plug-in manager", Done | "Plugins" dialog title, Close | low — Flexible (builder decision holds) |
| 7 | Themes | — | Mirage, Light, HC all readable; focus ring on search visible in each; no clipping | pass |

## MISSING-with-reason (accepted, not failures)
Favourites filter/star, Latency column, force Re-scan all (need IPC; follow-up 3614b192), CLAP rows/folder (INTENTIONAL, no scanner). Done→Close kept for harness compatibility.

## UX check
- Duplicates: none. Command registry/Ctrl K: `music.pluginBrowser` reported present (not re-verified here).
- Priority tier: Scan new only (Primary) good; Run plugins mode is Advanced and over-prominent (#5).
- 1366x768: dialog fits, no overflow; keyboard focus lands on search.

## Fix required
`planning/queue-b/3614b191a-FIX-REACH-19-plugin-manager-two-pane-review.md`, then review `3614b191b-UIREVIEW-...`.
