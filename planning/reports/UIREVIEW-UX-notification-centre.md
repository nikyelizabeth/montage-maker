# UIREVIEW-UX-notification-centre

Agent: claude
Verdict: **FAIL** (2 medium, 3 low)
Result: done (fix task queued)

Evidence read: `planning/designs/concept/NotifyHelpV1.png` and the three shots `planning/app/shots/ux-notification-centre-{all,exports,dnd}-mirage-1440.png`. Only Mirage 1440 exists; no other theme, 1366x768 or Help+Notifications shot was provided.

## Visual differences
| Element | Board | App | Difference | Severity |
| --- | --- | --- | --- | --- |
| Panel vs top bar | Panel sits below the top bar. Bell with badge and Help button stay visible. | Panel is full height from y=28 and covers the right side of the top bar. Bell, badge, avatar and Help are half hidden behind it. | The bell that opened the panel can't be seen or clicked to toggle it. The top bar looks broken. | medium |
| Help + Notifications together | Two columns, Help left, Notifications right. | No shot shows both. The builder says Help shifts left. | Unverified layout, and not shown at 1366. | medium |
| Panel width, header | Wider panel (~440 px) with larger title. Filter tabs are a pill group. | ~370 px panel. Tabs are an underline row. Close X added. | Styling only, still on tokens. | low |
| Update card accent | Blue dot and bar. | Pink accent dot and bar. | Builder uses tokens (recorded). Blue vs pink status colour is a mismatch. | low |
| Studio behind panel | Music studio. | Home. | Panel is global (MISSING-with-reason, not a failure). | n/a |
| DND shot | n/a | "Do not disturb · on" turns pink and the unread count disappears. Mark all read is greyed out. | Mark all read is disabled while DND is on, though it has no connection to DND. | low |

## UX checks
| Check | Finding | Severity |
| --- | --- | --- |
| Honest UI | "Change folder" (failed export) and "Details" (plug-in) both just open Jobs. They don't change a folder or show plug-in details. Labels promise something else. | medium |
| Seeded demo cards | Cards are seeded only for the harness. Agents tab is empty in the real app and no agent bus exists. Acceptable if it shows a real empty state (not shown). | low |
| Command registry | `notifications.open` registered (Help menu, Ctrl K, bell). Good. | pass |
| Keyboard | Esc closes (per report). No focus-trap or focus-return evidence. | low |
| Small window | 1366x768 not shot. | low |

## Medium findings go to the fix task
1. Panel overlaps the top bar. Start it below the top bar so the bell and Help stay usable.
2. "Change folder" and "Details" labels do not match their actions. Make them do what they say, or relabel to "Open Jobs".
3. Re-shoot with Help and Notifications open together, and re-shoot at 1366x768.

## Next
`planning/queue/UX-notification-centre1a-FIX-UX-notification-centre-review.md` and a new review `UX-notification-centre1b-UIREVIEW-UX-notification-centre1a.md`. The review-loop cap applies: further differences go to queue-hold.
