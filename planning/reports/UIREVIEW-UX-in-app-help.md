# UIREVIEW-UX-in-app-help

Agent: Claude
Result: done
Verdict: FAIL (2 medium, lows). Fix task queued: UX-in-app-help1a.

Reviewed: planning/designs/concept/NotifyHelpV1.png, NotifyHelpV2.png vs planning/app/shots/ux-in-app-help-{screen,guides,shortcuts,show-me,ctrlk-help}-mirage-1440.png (all read). Only Mirage 1440 shots exist; the notifications column is deferred (3554d, manager decision), so it is not judged.

## Visual differences
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Search field | "Ask or search help..." under the tabs on every tab, incl. For this screen | Only on the Guides tab (TutorialPanel.tsx:230); For this screen and Shortcuts have none | Search is missing where users land first | medium |
| Show-me step | Spotlight ring on the target element plus a small callout (title, one sentence, Back / Next) | Callout pinned top-left with a long paragraph, a close X, Skip tour, and a duplicate "Next step" tooltip under the button; the target is only a pink ring on the page pill | Callout is paragraph-heavy and clutters; board uses 1 sentence. Step 1 of 10 for a Home tour is long | medium |
| Panel header | "Help" with tabs inline on the same row | Title row plus a separate full-width tab row, close X | Layout differs; Flexible tier (placement) | low |
| For this screen content | Task tips ("Record a take" ...) then SHORTCUTS HERE keycap grid | Home tips plus Show me / Open the demo project buttons, then SHORTCUTS HERE | Matches in structure; keycaps are plain mono text rather than boxed keys | low |
| Footer | "Works offline - guides ship with the app" | Missing | Small reassurance line absent | low |
| Panel chrome | Rounded card inset from the window edges | Flush full-height dock | Flexible; acceptable | low |
| Ctrl K Help results | Not on board | Help articles listed under HELP after every command group | Good addition; articles sort below unrelated commands for the query "export" | low |

## Usability table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | Show-me callout has both an X and Skip tour; Next shows a tooltip duplicating its label | low |
| Priority tier | Show me is a primary pink button on For this screen - right. Search buried on the Guides tab - wrong tier | medium (above) |
| Commands/shortcuts | F1 and ? open Help, Ctrl K lists Help articles: good | ok |
| Small window | Only 1440 shot; Home header is clipped by the known Home header overflow bug (Help button hidden under the panel on Home) | low (known, not this task) |
| Evidence gap | No shot of a studio screen (Music Arrange, the board's target) or of other themes/1366 | low; builder to add in the fix |
| Honesty | No control does nothing in the shots | ok |

## MISSING (stated reason)
- Notifications column: deferred to 3554d (manager decision), not a failure.

## Follow-up
- Fix task: planning/queue/3554c1a-FIX-UX-in-app-help-review.md. Review cap applies: one fix round, then no further review loop. A new review follows: UIREVIEW-UX-in-app-help1b.
- Checks: no commands run; no code changed.
