# UIREVIEW — REACH-10 Browser Send to project
Agent: claude (Opus-slot review, run as Sonnet 5.5)
Reviewed: BrowserV5.png + reach-10-browser-send-to-project-{mirage,light,hardware,hc}-1366x768.png (all Read). Product code not changed; harness not re-run.

## Verdict: FAIL (medium: evidence does not show the headline surfaces)

All four shots show only the toolbar (Media, Save to Library, Send to project) and the Media panel in its "no Library" state. The board's key element, the page right-click **Send to project** menu, and the new Media bulk CTA, Captures and Downloads Send actions are not in any shot. The report's "PASS 10/10" cannot be confirmed visually.

## Difference table
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Page right-click menu | "Send to project" header + target row (Coast — Music Video / Library), Preview/Download/Copy link, licence note | No shot of the context menu | Not shown; cannot verify label, target row, or that it is not a duplicate of Save to Library | medium |
| Media box bulk CTA "Send to project N" | n/a (board: Save to Library top right) | Not visible; panel shows "There is no Library to add the files to." and a disabled, checked "Add to the Library" | The one state shown is the dead end; no empty-selection or Library-on state shown | medium |
| Captures / Downloads Send | Downloads rows say "Saved to Library · Sounds › Coast" with no Send | Side panel not shown | Not evidenced | medium |
| Toolbar placement | "Send to project" in studio bar (top right) beside Downloads | In the browser toolbar next to Save to Library | Different place (acceptable, intent kept); but two adjacent look-alike buttons of equal weight (Save to Library / Send to project) with similar download icons, differing only by label | low |
| Send to project icon | n/a | Same download-arrow glyph as Save to Library and the Downloads icon | Look-alike; suggests a project/arrow-into glyph | low |
| Media panel | n/a | Right column clipped: text "Applies to eve…", dropdown cut off, horizontal scrollbar at 1366x768 | Overflow, likely pre-existing but sits in the surface this task extends | low |
| Tooltips / disabled reason | n/a | Not visible (no hover shot) | Cannot confirm Send explains "no project open" or "no Library" | low |
| Themes | n/a | Mirage, Light, Hardware, HC all render readable, focus/active (Media pink) clear | none | none |
| Menu row, tokens, DEV badge | Menu row present | Present | none | none |

## UX check
- Duplicates: toolbar button + Tools > Browser + Ctrl K are one command (builder says registry; consistent). Look-alike toolbar buttons noted above.
- Next step: after Send, no evidence of a confirmation or undo hint.
- Keyboard/focus: not evidenced.
- Builder decisions (one open project, Documents target dark, Library-first then addAssets) are acceptable and honest.

## MISSING (with reason)
- Multi-project submenu and "Documents · Sources list" target: dark by decision (single project session, Documents studio not built).
- Licence line "Keeps source page + licence (CCO)": not built, out of scope.

## Follow-up
Fix task `planning/queue-b/3614b101a-FIX-REACH-10-browser-send-to-project-review.md` written (shots + distinct icon + panel clip). A review `3614b101b-UIREVIEW-REACH-10-browser-send-to-project` must follow it.
