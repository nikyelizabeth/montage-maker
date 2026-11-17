# UIREVIEW-REACH-11 — HD-3 offline Help viewer (round 2, after FIX-REACH-11)
Agent: Claude
Result: done
Verdict: **PASS** (no high/medium differences; 3 low notes)

Reviewer: independent (did not build this screen). Read the board NotifyHelpV1.png and all 8 app shots (mirage, light, gray, pink, hc, ctrlk, kbd-focus, kbd-esc) at 1366x768.

## Prior findings
| # | Prior finding | Now | Status |
|---|---|---|---|
| 1 (medium) | Duplicate page title | Opened page shows one title ("IN-APP HELP" heading) then the body; no second "In-app Help" H1 in any theme | FIXED |
| 2 (medium) | Nested list rendered as literal `- ` run-on | "Tabs:" renders as real nested bullets (For this screen / Guides / Shortcuts), bold preserved, indented | FIXED |
| 3 (medium) | Ctrl K shot did not show the palette | ctrlk shot shows Command Search with query "in-app help", HELP group, "In-app Help" row highlighted, other "Help article" rows | FIXED |
| low | Raw `.md` path in meta | Meta reads "Offline reference · Settings" | FIXED |
| low | Back link focus not visible | kbd-focus shot: "← All topics" has a clear pink focus ring | FIXED |

## Difference table (board NotifyHelpV1 "Help" panel vs app)
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Panel placement | Side panel over studio, right | Side panel over Home, right, Esc closes (kbd-esc shot confirms) | none | — |
| Tabs | For this screen / Guides / Shortcuts | Same three, Guides active (pink underline) | none | — |
| Search field | "Ask or search help..." | Same, placeholder uses a different example ("how do I export?") | wording only | low |
| Content cards | Task cards with title + one line | Guides tab opened on a long Markdown article, not a card | intended: the offline article viewer is new vs the board; not in the board | low (design note) |
| Footer | "Works offline · guides ship with the app" | "Works offline · guided topics and Markdown pages ship with the app · no network", wraps to 2 lines | honest, slightly longer | low |
| Article title style | Card titles bold | Title is a small uppercase eyebrow ("IN-APP HELP"), body headings bolder than the title; hierarchy is weak | title less prominent than "Open Help" subheading | low |
| Tooltip artifact | n/a | In light/gray/pink/hc shots the "Search every command and setting (Ctrl+K)" tooltip is stuck open over the top bar | harness artifact (mouse hover), not product | low |

## UX check
- Duplicate controls: none; one Help panel, one back link. The top bar "? Help" and Help menu open the same panel.
- Discoverability: opened via F1 / ? Help / Help menu (per builder checks 12/12) and Ctrl K HELP rows, which list offline pages as "Help article".
- Honesty: footer states offline / no network; page text says nothing is uploaded.
- Keyboard/focus: search field focused with ring on open; back link focus ring visible; Esc closes. OK.
- 1366x768 usability: panel ~380 px wide, scrolls internally, no clipping; text readable in all five themes (contrast fine in light, hc, pink, gray).

## MISSING (with reason)
- Task cards / "Show me" style cards of the board on the Guides tab: not part of HD-3 (offline Markdown viewer); not built here.

## Not done (low only, no second fix queued — review-loop cap)
- Strengthen the article title style (larger than body subheadings) — polish, goes to visual polish v5.
- Search placeholder wording aligned with the board; harness should move the mouse away before shooting so the tooltip is not stuck.

No high or medium differences. Manager writes the SIGNOFF line.
