# UIREVIEW-IMG-quick-edit
Agent: claude
Result: done

## Verdict: PASS (0 critical, 0 high; 3 medium, 3 low -> follow-up FIX proposed, not blocking)

Reviewed independently by Reading the images myself. No Image Studio board exists (builder's report says so), so the reference is docs/ux-guidelines intent and the owner rules in CURRENT-RULES.

## Evidence actually read
- `docs/help/image/images/image-quick-edit-crop.png` (Mirage 1366x768, Crop tab after Turn right): real Image Studio page with the quick-edit panel.
- `docs/help/image/images/image-quick-edit-adjust.png` (Mirage 1366x768, Adjust tab).
- **Evidence problem:** the three `planning/app/shots/image-quick-edit-{crop-mirage,adjust-mirage,original-light}-1366x768.png` files in the working tree do NOT show Image Studio. All three show the Library page (the harness check was re-run/overwritten by a later check, or shot before the page switched). Only the two help images show the feature. Not seen: Filter tab, Show original state, Light theme or any other theme of the studio, a large-still loading state, an error state (no shot exists; judged from code only: `busy` loads the Open button, `ErrorNotice` shows `r.reason`, Export is disabled while busy).

## Difference / finding table
| # | Element | Expected | App | Severity |
|---|---|---|---|---|
| 1 | Preview placement | Picture centred/filling the area beside the panel | Preview sits top-left at natural size; ~600px of empty dark space between picture and panel at 1366x768 | medium |
| 2 | Crop affordance | See the crop on the picture | Crop is sliders only; the preview shows the result of crop but no overlay/guides while adjusting (builder decision, accessible) | medium |
| 3 | Size caption after turn | Caption matches shown picture | Crop shot shows a 312x448 portrait preview while caption says "448 x 312 px" (likely the source size, but unlabelled) | medium |
| 4 | Evidence coverage | Shots of every tab, Original view, Light + one more theme, error/loading | Filter tab, Show original, other themes and error/loading not shot; harness shots mislabeled (Library) | low (process) |
| 5 | Slider readouts | Aligned value column | Values right-aligned in mono font; OK. Left/Top/Width/Height sliders have differing track starts (label widths) | low |
| 6 | Top bar controls | Export controls grouped | Quality value "90" floats far right of its slider, detached from the label | low |

## Checks requested by the task
- **No fake layer chrome:** PASS. No layers panel, blend modes or history list; only Crop / Adjust / Filter tabs.
- **Export does not imply overwrite:** PASS. Button reads "Export as new file", caption reads "The original stays untouched; export makes a new file."
- **Help "?" not long on-canvas essays:** PASS. One short caption line; no hint paragraphs in the panel (explanations are in `docs/help/image/image-studio.md`).
- **Non-destructive affordances:** PASS. "Show original" toggle and "Reset edits" are visible, secondary-tier buttons at the bottom of every tab.
- **Loading/error states for large stills (code only, not shot):** Open button uses `loading={busy}`, Export disabled while busy, `ErrorNotice` for failures. Large-image memory budget test was deferred by the builder (IMG-large-budget landed separately per git log).

## UX table (philosophy 2026-11-08)
| Check | Result |
|---|---|
| Duplicate controls | None. Rotate left/right also exist as registry commands `image.rotateLeft/rotateRight/resetEdits` (one implementation, several access points) - fine. |
| Priority tiers | Primary: Open picture, Export. Secondary: tabs and sliders. Reset/Show original at the end - OK. |
| Registry / Ctrl K | Rotate left/right/reset registered, gated by `image-studio`. Crop, Show original, Filter choice and Export are not registered commands (Export, Show original: low gap). |
| Labels | Clear. "Shape" for aspect presets is fine. |
| Next step obvious | Empty state has Open picture as the primary button. After editing, Export as new file is the obvious step. |
| Small window | At 1366x768 everything fits; the Adjust panel's ten sliders fit without scroll. The empty space (finding 1) wastes room. |
| Keyboard | Sliders and tabs are native/Button components; not walked in this review (no keyboard shot). |

## FIX task
High/medium findings exist only for polish (1-3). Per the review-loop cap (one fix round), the proposed fix is Id `IMG-quick-edit-polish` (center/fit the preview in its area, add a crop guide overlay or at least a dimension caption for the edited size, correct the caption to the edited output size, re-shoot all tabs in Mirage + Light, keep harness shot names pointing at Image Studio). The manager places it; I did not write a queue file (planning/queue is outside this task's Owns). Nothing here blocks PASS.

## Not done
- I did not run the harness; the existing shots were sufficient to judge the screen but not the Filter tab or other themes.
- Manager: delete none.
