# UIREVIEW-IMG-retouch-2 (1500b22b)
Agent: claude-opus
Result: done
Verdict: PASS (0 critical, 0 high, 0 medium, 3 low). No fix round (review-loop cap reached; nothing medium or higher remains anyway).

Evidence I read myself: `planning/app/shots/image-retouch-mirage-1366x768.png`, `image-retouch-light-1366x768.png`, `image-retouch-hc-1366x768.png`; `planning/reports/UIREVIEW-IMG-retouch.md` (first review); `planning/reports/1500b22a-FIX-IMG-retouch-review.md`; `src/renderer/src/components/image/imageRetouchUi.tsx:84-139` (overlay). I did not run the app or the harness. The fix report quotes harness PASS lines, but I did not re-run them.

## The three medium findings from the first review
| Finding (first review) | Mirage | Light | High contrast | Status |
|---|---|---|---|---|
| Tab row overflows the 300 px panel; page gets a horizontal scrollbar | Crop/Adjust/Filter/Local/Retouch all fit inside the panel border. "Retouch" (active, accent pill) is fully visible. No page scrollbar. | Same, readable on the light surface | Same, and the outlined panel border stays visible | Fixed |
| No brush-size cursor ring | The overlay now draws a hover ring at `rpx` (`:131-137`), plus a dashed inner ring at radius x Hardness when Hardness < 0.95. Not visible in the shots because the pointer is off the picture. The fix report's DOM assert (`w 36.86 = h 36.86` on a 640x480 picture) covers it. | n/a (same code) | n/a | Fixed (code + DOM assert; no visual shot) |
| Source ring and stroke stretched on non-square pictures | SVG viewBox is now pixel space (`0 0 box.w box.h`, measured with a ResizeObserver, `:85-93,128`). The radius is a fraction of the longer side, matching the engine (`:109`). Circles are round by construction. | n/a | n/a | Fixed |

The low "hint lines" finding is also fixed: there are no permanent hint paragraphs in any shot, and the spot-heal and source-point guidance are now `title` tooltips (`:153,164`).

## Remaining differences (all low, to queue-hold / visual polish; no new task)
| Element | Expected | App | Severity |
|---|---|---|---|
| Hover/source ring evidence | A real screenshot of the ring over the picture | Only the DOM assert proves it. No shot shows the ring, so its contrast over bright or accent-coloured pixels in each theme is unverified. A single 1.5 px accent stroke may be hard to see on pink or light areas. | low |
| Undo | Ctrl+Z, like other editors | Only the "Undo last stroke" button (Image Studio design, unchanged from the first review) | low |
| "Off" tool state | It is obvious how to stop painting | Unchanged from the first review | low |

## Usability check
- No duplicate or look-alike controls in the tab. Tool select, then sliders, then Undo, then the stroke list (with toggles and Remove), then Show original / Reset edits is a sensible order.
- At 1366x768 the whole panel fits without scrolling. There is plenty of free space below it.
- The status line "The original stays untouched; export makes a new file." stays visible and accurate. It is a single status line, not a hint paragraph.
- Themes: Mirage, Light and HC are all readable. Accent sliders, checkboxes and the active tab are visible in each. The HC panel border and button outlines are present.

## Not verified
1440x900, scales 125/150/200 %, and the remaining themes (Studio, Hardware, Gray, Pink) were not shot. The tab row is 100 % of the panel's width, so larger sizes only get roomier.

## Follow-ups
None queued. The three low items are recorded here for visual polish (queue-hold) per the review-loop cap.
