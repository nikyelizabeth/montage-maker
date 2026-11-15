# UIREVIEW-REACH-19-plugin-manager-two-pane
Agent: claude
Result: done
Verdict: **FAIL** (medium differences; one fix task queued)

Reviewed: PluginsV2.png (board) and reach-19-plugin-manager-two-pane-{mirage,light,hc}-1366x768.png, all read. Product code untouched.

## What passes
- Folder paths are single-line with ellipsis (`C:\Users\Public\Docum...`); the mid-word wrap from the first review is gone.
- Populated list: 9 rows, Problems badge 9, selected quarantined row with detail.
- Run plugins (Advanced tier) sits in the side pane under Scan, not in the list header. No duplicate controls.
- Menu row present. Mirage, Light and HC are all readable, with visible focus ring and selection.
- Re-scan all is visibly dimmer than Scan new only, which reads as intentional secondary rather than a look-alike disabled primary.

## Difference table
| element | board | app | severity |
|---|---|---|---|
| Status column | one short word (`OK`) | the message ("The scanner crashed while reading this plugin. exit code 0xC0000005") wraps to 5-6 lines in a ~150px cell, so each row is 160-300px tall and only ~3.5 of 9 rows are visible | medium |
| Selected-plugin actions | Retry scan and Run isolated are visible beside the detail | the detail block starts at the bottom of the side pane; "Retry scan" is not visible in any shot and needs scrolling. The task required it in the shot. | medium |
| Horizontal scrollbars | none | list and side pane both show horizontal scrollbars, so content is clipped. "Quarantined: The scanner crashed" is cut at the pane edge. | medium |
| Name cell | left-aligned, bold | centred and wrapping (`Crashes On / Scan.vst3`); it does not line up with the left-aligned header | low |
| Summary line | "N plug-ins" | "0 plugins · 9 problems" | low |
| Evidence state | healthy plugins mixed with problems | all 9 rows are Quarantined, so the OK-row and star styling is not demonstrated | low |
| Re-scan all / Favourites / Latency / CLAP / chains pane | present | absent | MISSING by manager decision (3614b192) |
| Page vs dialog | full page | modal dialog | MISSING, accepted Flexible-tier deviation (dialog reachable via Tools › Plugins…) |
| Host studio | n/a | Music Video studio, because Music blanks (React #185) | not failed, per manager decision |

## Checks
- Ctrl K / Tools access: not changed by this fix; the dialog opens from Tools › Plugins….
- Keyboard focus: the search field shows a focus ring in all three themes.
- 1366x768: the dialog fits inside the window. Density is the problem (see Status column).

## Follow-up
Fix task: `planning/queue-b/3614b191c-FIX-REACH-19-plugin-manager-two-pane-review.md`. A new review `3614b191d-UIREVIEW-...` must follow it. Per the review-loop cap, this is the one fix round; anything further goes to queue-hold.
