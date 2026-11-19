# UIREVIEW-CE-credits-roll

Agent: claude
Reviewer: independent (did not build). Verdict: **FAIL** (3 medium, 2 low)
Evidence read: planning/app/shots/ce-credits-{mirage,light,hc}-1366x768.png (all three viewed). No concept board exists (generator feature). Builder report: planning/reports/CE-credits-roll.md. No other shots taken (check-run not needed; the missing items are visible in the existing shots).

## Difference table
| # | Element | Expected | App (shots) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | CreditsEditor in clip inspector | Selecting the Credits clip shows the editor (rows, paste, timing, columns) | Properties shows "Clip: Clip", generic Video tab (Apply to / Clips / Photo length). The editor is not visible in any of the 3 shots, although the builder report says "editor present" | Core feature of the task is unevidenced; reviewer cannot judge paste/timing/columns clarity | medium |
| 2 | Timeline clip label | Builder says null-source generators now use `clip.title` | Selected clip on Main lane is labelled "black" in all 3 themes | Label contradicts the claimed change; creator cannot tell a credits clip from a black clip | medium |
| 3 | Preview content | Credits text visible (rolling/crawling rows) at a mid-scroll frame | Preview shows black frame with a single small "Credits" caption at the bottom; no rows or scroll | Cannot confirm the roll renders; the shot is a placeholder frame, no mid-scroll or crawl shot (builder lists this as optional follow-up) | medium |
| 4 | Help images | docs/help/video/images/ce-credits-*.png | Glob finds none | Help page `docs/help/video/credits-roll.md` ships without real harness screenshots (HD-1/2 rule) | low |
| 5 | Selection in HC | Clear focus/selection | Selected clip uses thick white outline; OK. Playhead label "0:25" overlaps the ruler tick (pre-existing) | none for this feature | low (pre-existing, not for fix) |

Passes: menu row present (File Edit View Media AI Tools Window Help); "Credits roll" chip appears in the Library Generators row beside Colour bars, Solid colour, Gradient matte, Countdown leader (consistent chip style); all 3 themes legible, tokens consistent, no clipped controls at 1366x768; brand/AI button/Export unchanged.

## Usability table
| Area | Finding |
|---|---|
| Discoverability: Generators | Good: "Credits roll" chip in the Library Generators group. |
| Discoverability: Media menu / Ctrl K | Not shown in any shot; reviewer cannot confirm. Fix task must show Ctrl K "Credits roll" result and Media menu entry. |
| CreditsEditor clarity (paste, timing, columns) | Not assessable: editor not in evidence. |
| Theme readability | Mirage/Light/HC all readable for what is shown. |
| Small window | Inspector at 1366x768 is only ~110 px tall in the Preview/Properties row and the clip section scrolls; an editor with rows + paste box will be cramped. Fix should show the editor at 1366x768 and confirm it scrolls and the paste field is reachable. |
| Keyboard | Not evidenced (Tab through rows, Enter to add row, Delete row). |

## Follow-up
Fix task queued: planning/queue-b/0400b041a-FIX-CE-credits-roll-review.md (requires a new review 0400b041b after).
