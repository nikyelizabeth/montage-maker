# FIX-UX-notification-centre-review

Agent: claude-opus
Result: partial (code fixes + tests done; harness shots blocked, follow-up planning/queue/3499v04a-FIX-UX-notification-centre-review-shots.md)

## Journey status
No journey stage changed. Notification centre stays reachable (bell, Help menu, Ctrl K); fixes are layout and label honesty.

## What / why (from UIREVIEW-UX-notification-centre medium findings)
1. **Panel covered the top bar** (bell/Help half hidden). The panel now starts just below the measured top bar: `NotificationCentre` measures `.header` bottom (ResizeObserver + resize) and sets `--notification-top`; CSS `.notification-centre` and the Help/Tutorial/Assistant panels (while notifications are open) use `top: var(--notification-top, 48px)`. Pure helper `notificationPanelTop()` in `src/shared/notifications.ts`.
2. **Dishonest labels.** "Change folder" (failed export) and "Details" (plug-in) only opened Jobs. Both are now **Open Jobs** (action id `open-jobs`). App.tsx still routes the old ids to Jobs for cards stored earlier. Failed exports always offer Open Jobs (previously only when destRoot was set).
3. **Mark all read vs DND.** Code never tied them; the review's DND shot was taken after the script had clicked Mark all read. Made explicit with `canMarkAllRead(items)` (unread > 0 only) and a test; the check script now asserts it is enabled with DND on.
4. Help page `docs/help/settings/notification-centre.md` updated (panel below bar, bell toggles, Open Jobs, Mark all read independent of DND).
5. Check script `planning/app/checks/ux-notification-centre.mjs` extended: runs at 1440x900 and 1366x768, asserts panel-below-bar, bell/Help hit-test, bell toggle closes, labels, DND/Mark all read, Help left of Notifications; shoots all/dnd/help per size.

Touched modules: renderer components (NotificationCentre), renderer App (notification action routing), shared notifications model, styles.css, help docs, check script. Deviation: `src/shared/notifications.ts` and the help page are outside the task's Owns list (labels and the model live there; Overlap-ok: yes); smallest change that fixes the finding.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/notifications.test.ts`: tests 10, pass 10, fail 0 (3 new: labels, Mark all read vs DND, panel top).
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `npm test` (full, CSS change): tests 4759, pass 4753, fail 0, cancelled 0.
- `npm run docs:map:check` was stale -> `npm run docs:map` regenerated (2071 inventoried files).

## In-app checks
Not run: `node_modules/electron/dist/electron.exe` is missing (same blocker as 5cbf45839 / MX5c1a2). No screenshots taken, so no board-vs-app table for the new layout this session. Checkpoints 1 and 3 (re-shoot 1440, Help+Notifications at 1440/1366, Read and compare) moved to 3499v04a.

## Not done / follow-ups
- 3499v04a-FIX-UX-notification-centre-review-shots (harness run, difference table, help screenshot). 3499v05 review now depends on it.
- Low findings (panel width ~440, pill tabs, blue update accent, focus return) not addressed: polish backlog if the 1b review lists them again.
