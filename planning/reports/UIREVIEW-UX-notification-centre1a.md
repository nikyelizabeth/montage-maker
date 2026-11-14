# UIREVIEW-UX-notification-centre1a

Agent: claude-opus
Result: done
Verdict: FAIL (0 high, 1 medium, 6 low). This is the last review round (review-loop cap), so the leftovers go to queue-hold polish (listed below). There is no fix round.

## Journey status
Unchanged. No source changed; review only. The fixes in c80fd3105 behave as specified in both sizes.

## Evidence (this session)
- `node_modules/electron/dist/electron.exe` exists (restored by the manager at 17:35).
- `npm run build`: ok (electron-vite, renderer built in 2.13 s).
- `planning/hw.ps1 check planning/app/checks/ux-notification-centre.mjs` (desktop mode): **28 PASS / 0 FAIL**, `{"pass":true}`. Key lines:
  - `PASS 1440: panel starts below the top bar {"panelTop":85,"barBottom":83,"bellClickable":true,"helpClickable":true}`
  - `PASS 1440: no "Change folder" / "Details" labels {... "labels":["Open folder","Play","Retry","Open Jobs","Open Jobs","Restart now","Tonight","View"]}`
  - `PASS 1440: Mark all read stays enabled with DND on (unread items) {"text":"Do not disturb · on","markAllDisabled":false}`
  - `PASS 1366: Help sits left of Notifications, both below the bar {"help":{"left":606,"right":986,"top":85},"notif":{"left":986,"top":85},"barBottom":83}`
  - `PASS 1366: bell click closes the centre again {"closed":true}`
- I took the shots myself in this session. The shots task (FIX-UX-notification-centre-review-shots) is still parked, and the manager note said "Take the shots now". Shots: `planning/app/shots/ux-notification-centre-{all,dnd,help}-mirage-{1440,1366}.png` and `-exports-mirage-1440.png`.
- I read the board `planning/designs/concept/NotifyHelpV1.png` and the shots help-1440, help-1366, dnd-1440 and all-1366.

## Fix items from the first review: all verified
| Item | Result |
|---|---|
| Panel covered the top bar; the bell and Help couldn't be clicked | Fixed. Panel top is 85, bar bottom is 83, and both buttons respond to clicks (1440 and 1366). |
| Bell didn't close the panel | Fixed (`closed:true`). |
| "Change folder" / "Details" labels with no backing action | Fixed. Both now read "Open Jobs". |
| Mark all read looked disabled with DND on | Fixed. It stays enabled while items are unread and is disabled only when everything is read (help shot). |
| Help and Notifications together | Fixed. Help sits directly to the left of Notifications and both start below the bar. |

## Difference table (board vs app, 1440 + 1366)
| Element | Board | App | Difference | Severity |
|---|---|---|---|---|
| Help panel bottom with notifications open | Both panels end above the status strip (y≈862) | The notifications panel ends at `bottom: 26px`, but the Help panel runs to the window bottom and covers the status strip between x 680–1060 (1440) and 606–986 (1366). The hint text is cut off ("Esc c") and the CPU reading shows as "87%"/"93%" with no "CPU" label. | Status info is hidden while both panels are open | **medium** |
| Panel widths | Help ≈440, Notifications ≈430 | 380 + 380 | Narrower, so card text is tighter; nothing is clipped | low (already deferred) |
| Filter tabs | Pill segmented group, top right of the header | Full-width underline/filled tab row under the title | Different style; same tabs and order | low (already deferred) |
| Card left accents | Only Export finished (green) and Export failed (red) have a coloured left bar | Every card has a coloured left bar (amber, pink, purple) | More colour than the board | low |
| Update accent | Blue dot | Pink dot and bar | Colour differs | low (already deferred) |
| Panel focus frame | Thin neutral border | A 2 px pink frame around the whole notifications panel when it has focus (dnd-1440, all-1366) | Heavy frame; it is a focus indicator, so keep it visible, but it could be thinner or inset | low |
| Close (×) buttons on both panels | None | Present | Extra control; useful, keep | low (accepted) |

Matches the board: titles, the four filters, card content and order, the time column, action buttons (with the agreed "Open Jobs" relabel), the primary "Restart now", the footer with Mark all read + Do not disturb · 1 h, the Help panel tabs (For this screen / Guides / Shortcuts), the search field, the "Shortcuts here" grid and the "Works offline" footer. The unread badge on the bell matches (2). At 1366 the notifications list scrolls and nothing is clipped.

Not compared: the screen behind the panels. The board shows a studio and the shot shows Home, which is irrelevant to the panels.

## Leftovers for queue-hold polish (no fix round, review-loop cap)
Polish backlog file: planning/queue-hold/UX-notification-centre1b-POLISH-help-panel-bottom.md.
1. **medium**: Help, Tutorial and Assistant panels should also use `bottom: 26px` while notifications are open. Cause: the `src/renderer/src/styles.css:8851-8856` rule `[data-notifications-open] .help-panel` (and its siblings) sets `top` and `right` but not `bottom`. Done when the help-1440/1366 shots show the full status strip ("Esc closes", "CPU nn%").
2. low: panel widths about 430–440 at 1440 (min with 100vw), plus pill tabs in the header.
3. low: coloured left bar only on export success/failure cards; blue accent for updates.
4. low: thinner or inset focus frame on the notifications panel.

## Not done
- Copying a help screenshot into docs/help/settings/images (FIX-shots cp3) is outside this task's Owns (planning/reports). It stays with the parked FIX-UX-notification-centre-review-shots task. Its cp1 (shots + PASS lines) is now done by this session's run, so that task only needs cp2 (its own table, which this review covers) and cp3.

## Commits
Report + STATE: see the commit that adds this file.
