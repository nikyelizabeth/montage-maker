# FIX-UX-notification-centre-review-shots

Agent: claude-opus
Result: done

## Re-run 2026-11-18 (claude-opus, task re-promoted; already done in 7ac2415e6)
No code changes. Re-verified only:
- cp0: `node_modules/electron/dist/electron.exe` exists (Glob).
- cp1: `npm run build` OK. `planning/hw.ps1 check planning/app/checks/ux-notification-centre.mjs`: 28/28 PASS (14 at 1440, 14 at 1366), `{"pass":true}`; e.g. `PASS 1440: panel starts below the top bar {"panelTop":85,"barBottom":83,"bellClickable":true,"helpClickable":true}`, `PASS 1366: Help sits left of Notifications, both below the bar {"help":{"left":546,"right":926,"top":85},"notif":{"left":926,"top":85},"barBottom":83}`, `PASS 1440: Mark all read stays enabled with DND on (unread items) {"text":"Do not disturb · on","markAllDisabled":false}`.
- cp2: re-read NotifyHelpV1.png and the all-1366, dnd-1440, help-1440 shots: same table as below; status strip visible with both panels open; no new medium difference.
- cp3: refreshed `docs/help/settings/images/notification-centre-help.png` from the new help-1440 shot (`npm run help:shot`, 237191 bytes); help page line 12 already references it.
- cp4: no code changed, so no tests needed.

## Journey status
No journey regressed. The notification centre and Help panels behave as the earlier code fix intended, at 1440 and 1366. With both panels open, the status strip is now readable next to them.

## What and why
This task finishes the harness half of FIX-UX-notification-centre-review. The code fixes were already in place, but the shots had been blocked because electron.exe was missing. The manager restored it.
- cp0: `node_modules/electron/dist/electron.exe` exists (found with Glob).
- cp1: `npm run build` passed. `hw.ps1 check planning/app/checks/ux-notification-centre.mjs` printed **28/28 PASS** (14 checks at each of 1440 and 1366) and `{"pass":true}`.
- cp2: I compared the board with the shots (table below). I fixed one medium difference and re-shot. After the fix the check was 28/28 PASS again.
- cp3: I copied the help shot to `docs/help/settings/images/notification-centre-help.png` using `npm run help:shot` and referenced it in `docs/help/settings/notification-centre.md`.
- cp4: typecheck OK, the notifications test passed 10/10, and the full `npm test` passed (details below).

## Code change (touched module: renderer styles, `src/renderer/src/styles.css`)
- With notifications open, `[data-notifications-open] .tutorial-panel, .help-panel, .assistant-panel` now get `bottom: 26px`, the same bottom as `.notification-centre`.
- Before the fix, these panels kept `bottom: 0` and covered the status strip. The 1440 help shot cut off "Esc closes" and "CPU 59%". After the fix, the full status strip is visible.

## Difference table (board planning/designs/concept/NotifyHelpV1.png vs app shots ux-notification-centre-{all,dnd,help}-mirage-{1440,1366}.png)
| Element | Board | App | Status |
|---|---|---|---|
| Panel top | Just below the top bar | panelTop 85, bar bottom 83 | matches |
| Bell + Help clickable with panel open | yes | yes (check PASS) | matches |
| Help left of Notifications | yes | yes, both top 85 | matches |
| Tabs All/Exports/Agents/Updates | pill tabs, All selected | underline/box tabs, All selected | low: tab styling (polish, see below) |
| Card set (Export finished/failed, Plug-in isolated, Update ready, Backup complete) | 5 cards | 5 cards, same text | matches |
| Card actions "Change folder" / "Details" | shown | "Open Jobs" | intentional (manager decision in the parent fix) |
| "ProRes: disk full" | ProRes | "Edit master: disk full" | intentional (owner rule: no "ProRes" in UI) |
| Update ready accent | blue dot | pink dot | low: polish |
| Panel width | ~430 px | 380 px | low: polish (manager decision: not in this fix) |
| Footer Mark all read / Do not disturb · 1 h | two buttons | two buttons; DND on shows "· on"; Mark all read is greyed out only when nothing is unread | matches |
| "N unread" next to title | not shown (badge 2 on bell) | "2 unread" + bell badge | low: extra info, kept |
| Status strip with Help + Notifications open | visible across the full width | was covered by the Help panel | **fixed** (bottom: 26px) |
| 1366: notification list | fits | scrolls (scrollbar), footer visible | ok: taskbar-safe |
| Help content | Music studio guides + shortcuts | Home-screen help (shot taken on Home) | ok: help is per screen |

## Tests (real output)
- `npm run typecheck`: `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/notifications.test.ts`: tests 10, pass 10, fail 0.
- `npm test`: tests 4863, pass 4856, fail 0, cancelled 0, skipped 7.
- `npm run build`: ok (twice, before and after the fix).

## Screenshots
- planning/app/shots/ux-notification-centre-{all,dnd,exports,help}-mirage-{1440,1366}.png (re-shot after the fix)
- docs/help/settings/images/notification-centre-help.png

## Follow-ups / not done
- Low-severity polish: panel width ~430 px, pill-style tabs, blue Update accent. These go to the queue-hold polish backlog if UIREVIEW-UX-notification-centre1a lists them. The parent task's manager decision already said this.
- UIREVIEW-UX-notification-centre1a already ran (54064ffd0). Its one medium item was that the Help panel covered the status strip when notifications were open. This task fixed it. **Manager: delete** `planning/queue-hold/UX-notification-centre1b-POLISH-help-panel-bottom.md` if that file holds only this item. If it also lists the low-severity polish, drop the bottom item and keep the rest.
- Other dirty planning files were in the worktree when the session started (line-ending churn in many planning/app/checks/*.mjs and CODEX-* files). I left them uncommitted.

## Deviations
None.
