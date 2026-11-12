# UIREVIEW-UX-in-app-help1a

Agent: claude-opus
Result: done
Verdict: FAIL on one medium (the panel covers the right end of the studio bar). This was already there in the first review and was listed as known there. Both medium findings from the first review are fixed, and so are three of its lows. This was the last review round (cap), so the remaining items are in planning/queue-hold/3554c1c-FIX-UX-in-app-help-polish.md. No fix task was added to the queue.

Reviewed (all images read myself): planning/designs/concept/NotifyHelpV1.png, NotifyHelpV2.png vs planning/app/shots/ux-in-app-help-fix-{screen,search,show-me,music-arrange}-mirage-1366x768.png and ux-in-app-help-screen-mirage-1440.png. The notifications column is deferred to 3554d by a manager decision, so I did not judge it.

## Visual differences
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Search field | Under the tabs on every tab | Under the tabs on For this screen (Home, Music Arrange). Typing "export" filters the guides and shows a clear ✕ | Fixed. The shots show the placeholder "Ask or search help..." without the example text. The builder says the example was added after the shots were taken | none (fixed) |
| For this screen, Music Arrange | MUSIC STUDIO · ARRANGE: Record a take, Comp, Loop, Freeze | Same heading, same four items and the same texts | Match. The app also has Show me / Open the demo project, which is intentional | none |
| Shortcut keycaps | Boxed keys in 2 columns (Space/R, L/Ctrl K, S/M) | Boxed keys in 2 columns, in the order Space/L, S/R, Ctrl+K/M | The order differs | low |
| Footer | "Works offline · guides ship with the app" | Same text at the bottom of the panel | Fixed | none |
| Show-me callout | Small eyebrow "SHOW ME · STEP 2 OF 3", a bold title in sentence case, one or two sentences, Back / Next | Eyebrow, then a title in large uppercase ("PAGES"), one sentence, Back / Next on the right, one ✕ | Fixed in content. The title style is heavier than on the board (uppercase, larger) | low |
| Show-me spotlight / dim | Glowing ring on the target, strongly dimmed page | Accent ring on the studio pill. The page is only slightly dimmed | Weaker dim, so the callout stands out less | low |
| Panel placement | Help panel sits **below** the top bar and covers only the studio content | Panel runs from just under the menu row and covers the right end of the studio bar. Home at 1366 and 1440: the bell, Help, Lock and account buttons are hidden. Music Arrange at 1366: the view switcher (Arrange/Mix/Editor), Export and AI are hidden | Main actions and the Help toggle itself are hidden while the panel is open | **medium** |
| Panel header | Title and tabs on one row | Title row, then a tab row | Flexible tier (placement). Accepted | low |
| Panel chrome | Rounded card inset from the window edges | Panel docked flush to the window edge | Flexible. Accepted | low |

## Usability table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | The callout has one ✕ and no Skip/Restart. Back/Next have no tooltip that repeats the label. Fixed | ok |
| Priority tier | Search now appears where users land (For this screen). Show me is a primary button. Right | ok |
| Next step obvious | The callout has one sentence and Next is clearly the primary button | ok |
| Hidden primary actions | While Help is open, Export/AI and the Help toggle are covered (see medium above). Esc and the ✕ still close the panel | medium |
| Search relevance | "export" also lists Getting started, Advanced Mode, Backgrounds... (they match on the body text). The best match is first, so Enter opens the right guide | low |
| Commands / shortcuts | F1, ? and Ctrl K still reach Help (unchanged) | ok |
| Small window (1366) | Panel width is fine and the content fits. Only the overlap issue above | (medium above) |
| Honesty | No control in the shots does nothing | ok |
| Menu-row hint | "every command is also in Ctrl K" on the Home menu row is a permanent hint line. It is outside this task | low (outside this task) |
| All themes | The shots are Mirage only (Studio, Hardware, Light, Gray, Pink and HC were not shot). The CSS change uses tokens (border, radius-sm, panel-2), so the risk is low. All themes still need checking before SIGNOFF | evidence gap |

## MISSING (stated reason)
- Notifications column: deferred to 3554d (manager decision). Not counted as a failure.

## Follow-up
- Held (review cap, last round): planning/queue-hold/3554c1c-FIX-UX-in-app-help-polish.md. It covers the panel overlapping the studio bar (medium), all-theme shots, the callout title style, dim strength and the keycap order. The manager decides when to re-queue it and gives SIGNOFF.
- Checks: I read the images only. No commands ran against the app and no product code changed.
