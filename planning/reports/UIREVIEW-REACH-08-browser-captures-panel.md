# UIREVIEW REACH-08 — Browser Captures box
Agent: claude
Verdict: **FAIL** (1 medium, 3 low)
Result: done

Reviewed independently: BrowserV5.png (Captures tab intent), the 4 app shots (mirage, light, hardware, hc at 1366x768), the builder report and `BrowserCaptures.tsx` (read from branch lane-b; not yet on develop). Product code untouched.

## Differences
| # | Element | Board | App | Difference | Severity |
|---|---------|-------|-----|------------|----------|
| 1 | Row title | Full item name ("Waves on pebbles.wav") | "Wave…", "Wind on d…" in all 4 themes | The icon button and the meta text share the row with the title, so the title gets ~60 px and the meta gets ~170 px. Names are unreadable, so you cannot tell which capture is which. Title must get priority; meta goes on its own line or truncates first. | **medium** |
| 2 | Row meta | Second line, small, muted ("Saved to Library · Sounds › Coast") | "Downloaded from https://exam…", "Saved from a Browser do…" truncated | Meta is also cut and not on a second line. The CSS from the Downloads rows (`browser-dl-topline`) is reused but the meta is not stacked. | low |
| 3 | Header "?" help button | Not on board | Circle taller than the "CAPTURES" label, floats between the count and "Open Library…", with a heavy focus ring in every theme | Reads as a stray control. Shrink to the same size as other box "?" buttons (match Downloads) and keep the ring only on focus-visible. | low |
| 4 | Row action | Board rows show progress/state, no action | External-link icon ("Show in Library") | An external-link glyph suggests leaving the app; the action goes to the in-app Library. Use the Library icon, or make the whole row the click target. Tooltip is correct. | low |
| 5 | Tab strip | Downloads / Captures / Bookmarks strip | Own box | Intentional (owner box rule, recorded in the report and Manager decisions). Flexible tier, recorded. | none |
| 6 | Section placement | Right side region | Right side region, 297 px wide, closes with X | Matches. | none |
| 7 | Count badge | n/a | "2" after the heading | Fine, readable in all themes. | none |

MISSING by design: Save to Library chrome (REACH-09), Send to project (REACH-10), page-still save (not in this task), Research-board pins (dark).

## UX and theme checks
- Help-text rule: no always-visible explanation paragraph in the seeded shots; help sits behind "?". The empty-state sentence (`BROWSER_CAPTURES_EMPTY`) is always visible when there are no captures. That is an empty-state hint, so it is acceptable, but it is the longest line in the box. Not queued.
- Themes: mirage, light, hardware, hc all render with readable text, visible borders and a visible toolbar pressed state for the captures button. No contrast failures seen.
- Duplicate controls: "Open Library…" in the header and the per-row action both go to `workspace.library`. Two paths to one command is allowed, but the per-row one promises "show this item" and does not select it. Deferred to the polish backlog.
- Not verified from the shots: keyboard order and a 1440x900 shot. The builder's harness reports 14/14 including the `?`/Esc behaviour.

## Follow-up
One fix task queued: `planning/queue-b/3614b081a-FIX-REACH-08-browser-captures-review.md` (items 1-4). Per the review-loop cap, no further UIREVIEW.
