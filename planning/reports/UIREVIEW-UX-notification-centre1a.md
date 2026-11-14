# UIREVIEW-UX-notification-centre1a

Agent: claude-opus
Result: done
Verdict: PASS (0 high, 0 medium, 5 low). This is a re-run after FIX-UX-notification-centre-review-shots (7ac2415e6). The earlier run of this review (54064ffd0, 2026-11-13) found 1 medium. That fix commit resolved it. This is the last review round under the review-loop cap, so the low items go to the queue-hold polish backlog. There is no fix round.

## Journey status
No journey changed. This task only reviewed; no source changed. The notification centre and Help panels work together at 1440 and 1366. The status strip stays readable while both are open.

## Evidence (this session, develop at 250e92cf5)
- `npm run build`: ok (main 2.23 s, renderer 3.65 s).
- `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-notification-centre.mjs` (desktop mode) printed **28 PASS / 0 FAIL** and `{"pass":true}`. Key lines:
  - `PASS 1440: panel starts below the top bar {"panelTop":85,"barBottom":83,"bellClickable":true,"helpClickable":true}`
  - `PASS 1440: Help sits left of Notifications, both below the bar {"help":{"left":680,"right":1060,"top":85},"notif":{"left":1060,"top":85},"barBottom":83}`
  - `PASS 1366: Help sits left of Notifications, both below the bar {"help":{"left":606,"right":986,"top":85},"notif":{"left":986,"top":85},"barBottom":83}`
  - `PASS 1366: Mark all read stays enabled with DND on (unread items) {"text":"Do not disturb · on","markAllDisabled":false}`
  - `PASS 1366: bell click closes the centre again {"closed":true}`
- I read these images: the board `planning/designs/concept/NotifyHelpV1.png` and the new shots `planning/app/shots/ux-notification-centre-help-mirage-1440.png`, `-help-mirage-1366.png`, `-dnd-mirage-1440.png` and `-all-mirage-1366.png`. This session's check run re-shot them.

## Earlier medium item: verified fixed
| Item | Before (54064ffd0) | Now |
|---|---|---|
| Help panel bottom with notifications open | The Help panel ran to the window bottom and covered the status strip. "Esc closes" was cut off and the "CPU" label was hidden. | Fixed. Help ends at the same bottom edge as Notifications (above the strip). At 1440 the strip reads in full: "… open as side panels over any studio · Esc closes", "CPU 91%", "Disk 308 GB free", "Ctrl+K Search everything", "? Shortcuts". At 1366 it reads "… Esc closes", "CPU 94%", the disk figure and the shortcuts. |

The first-round fix items are still in place: the panel starts below the bar, the bell and Help respond to clicks, the bell closes the panel, the labels read "Open Jobs", and Mark all read stays enabled while items are unread.

## Difference table (board vs app, 1440 + 1366)
| Element | Board | App | Severity / status |
|---|---|---|---|
| Panel top / Help left of Notifications | Below the top bar, side by side | top 85 > bar 83, side by side | matches |
| Status strip with both panels open | Fully visible | Fully visible (1440, 1366) | **fixed** (was medium) |
| Titles, the 4 filters, card text and order, time column, actions, primary "Restart now", footer buttons | as board | as board ("Open Jobs" and "Edit master" are intentional relabels) | matches |
| Help tabs, search field, "Shortcuts here" grid, "Works offline" footer | as board | as board (the content is Home help because the shot was taken on Home) | matches |
| 1366 notification list | fits | scrolls, footer visible, nothing clipped | ok (taskbar-safe) |
| Panel widths | Help ≈440, Notifications ≈430 | 380 + 380 | low (polish) |
| Filter tabs | Pill group top right of the header | Full-width tab row under the title | low (polish) |
| Card left accents | Coloured bar only on export finished/failed | Every card has a coloured bar | low (polish) |
| Update accent | Blue | Pink | low (polish) |
| Panel focus frame | Thin neutral border | 2 px pink frame on the focused notifications panel (dnd-1440, all-1366) | low (polish; keep a visible focus ring) |
| Close (×) on both panels, "2 unread" next to title | not shown | shown | accepted (useful extras) |

## Leftovers for queue-hold polish (no fix round, review-loop cap)
Backlog file: `planning/queue-hold/UX-notification-centre1b-POLISH-help-panel-bottom.md` (outside this task's Owns, so I did not edit it).
- **Manager:** cp1 in that file (the medium Help panel bottom fix) is already done by 7ac2415e6 and verified here. Strike cp1 and keep cp2–cp5 (widths and pill tabs, accents and blue update colour, thinner or inset focus frame, full test plus all-themes check). The file name still says "help-panel-bottom" and could be renamed to `...-POLISH` when it is re-queued.

## Not done
- Nothing in scope. The help screenshot copy into docs/help was done by FIX-UX-notification-centre-review-shots (cp3).

## Deviations
- The worktree had dirty planning files at entry: line-ending churn in many `planning/app/checks/*.mjs`, CODEX-* files and `docs/MAP.md`. I left them uncommitted. The commit holds only this report.

## Commits
Report: see the commit that adds this version of the file.
