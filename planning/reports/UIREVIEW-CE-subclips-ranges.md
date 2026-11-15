# UIREVIEW-CE-subclips-ranges
Agent: Claude
Result: done
Verdict: FAIL (3 medium, 3 low). One fix task queued: CE-subclips-ranges1a-FIX-subclip-markers-ui.

Reviewed independently. I read all three app shots. No concept board exists, so the reference is the help page (read from `lane-b:docs/help/video/subclips-and-chapters.md`) and the owner UX philosophy. The feature code lives on `lane-b` (`5bd83a9e9`), not on develop. The `docs/help/video/images/subclips-*.png` files are not on develop either, so I could not read them. The code check was limited to a `git grep` on lane-b.

## Difference table
| # | Element | Expected (help / philosophy) | App shot | Severity |
|---|---|---|---|---|
| 1 | Library subclip badge and child rows | Media card shows a "Subclips" badge and a child row per range (name, times, Subclip badge, Add, x) | `ce-subclips-ranges-library-mirage-1366x768.png` shows only a plain clip card and an open context menu. The harness never seeded a subclip, and the builder's report admits it ("not seeded"). The headline UI of the feature has never been shown or reviewed. | medium (evidence gap) |
| 2 | "Create subclip from In/Out" menu item | Visible in the clip context menu | In the shot, a tooltip ("Play or view this item...") covers menu rows 2-4. The item cannot be seen. The harness text check passes, but the image does not prove it. | low |
| 3 | Markers panel buttons | Shared `Button` styling | **Set In**, **Set Out** and **Range from I/O** render as bare text with no button chrome (both themes). Only "+ At playhead" and the clear control look like buttons. This is the same "unstyled buttons" defect found on the 1.6.18 edit strip. | medium |
| 4 | Clear I/O control | Labelled | A bare "x" next to Range from I/O. Its meaning ("Clear I/O") is unclear without a tooltip or label. | low |
| 5 | I/O state | Marks visible, so Range from I/O is predictable | Nothing shows the stored In/Out times, or that none are set. Range from I/O is always enabled and looks the same, so users cannot tell what it will create. | medium |
| 6 | Footer | No explanation lines in the working UI (CURRENT-RULES "Help text stays out of the way") | The permanent line "Also written as chapters when you export" is an explanation paragraph. "YouTube file..." wraps alone onto a second row, so the footer is untidy at 1366. This line belongs behind a "?" popover or tooltip. | low |

## Usability table
| Check | Result |
|---|---|
| Duplicate controls | "At playhead" and the M key are the same command, as intended. No duplicate on-screen controls found. |
| Priority tier | Set In/Out and Range from I/O are Secondary and sit in the Markers panel. This is acceptable. Subclip creation is Secondary (context menu only). |
| Labels | "Set In/Set Out" is ambiguous next to the source-monitor I/O. The panel does not say it uses the program playhead, and that is only explained in the help page. The bare "x" is unclear (item 4). |
| Ctrl K | **Gap.** `git grep subclip` in `src/shared/commands.ts` and `src/renderer/src/commands` on lane-b returns nothing. "Create subclip from In/Out", "Set In", "Set Out" and "Range from I/O" are not registered, which breaks the "one command = one registry implementation" rule. The help page only mentions Command Search > Markers. |
| 1366x768 | The Markers popover overlaps the right side of the ruler and clips. It is usable but crowded. The footer wraps (item 6). |
| Keyboard/focus | Not provable from static shots. No focus ring is shown. The fix task asks for a keyboard walk. |
| Themes | Mirage and Light were reviewed. Disabled export links in the empty state are low-contrast in Light but readable. High-contrast, Gray, Pink and Hardware were not shot, so they are untested. |
| Menu row / brand / honesty | Menu row present and brand correct. The empty state is honest. |

## Follow-up
`planning/queue/CE-subclips-ranges1a-FIX-subclip-markers-ui.md`. It covers items 1, 3, 5 and the Ctrl K gap as the must-fix set, with items 2, 4 and 6 as in-scope polish. It carries no new UIREVIEW, because the owner's rule says a second round is only for blocking or major defects.
