## STATE (updated 2026-11-08T20:00 by claude-opus)
Last commit: 26bab1fe browser-* baselines (also d9d6cb4a code, 8599d4fb evidence)
Done: CP1-10
Next action: none; re-review 3451yi1b queued
Failing: none
Files in progress (uncommitted): none of mine. WARNING: 19 pre-existing files are wrongly STAGED (browser-view-mirage.png help image + 18 fix-browser-*-1440x900.png). Run `git restore --staged` on them; this agent session may not unstage.

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-FIX-browser-bar-panels-lock-previews-review
Release: 1.6.9
Lane: A
Size: medium
Depends: UIREVIEW-FIX-browser-bar-panels-lock-previews
Owns: src/renderer/src/components/BrowserView.tsx, src/renderer/src/components/PageMedia.tsx, src/renderer/src/components/BookmarksBar.tsx, src/renderer/src/components/SecretPad.tsx (Browser unlock card layout only), src/renderer/src/styles.css (browser selectors only), src/renderer/src/ui/ (only if a shared control is missing: add it to the library), src/renderer/src/components/icons.tsx, src/shared/commands.ts (browser commands), src/shared/menuModel.ts, src/renderer/src/store/menuItems.ts, src/shared/helpTopics.ts, docs/help/browser/, docs/spec/2026-11-03-ui-command-map.md, planning/app/checks/fix-browser-boxes-shot.mjs, test/*browser*.test.ts(x), test/ui/baselines/browser-* (only rows this change touches, with cause), planning/reports/FIX-FIX-browser-bar-panels-lock-previews-review.md, planning/reports/fidelity/browser*.png, planning/queue (the re-review file only)
Must-not-touch: src/main/browser.ts lock/unlock and IPC guards, crypto, password verification, saved password store format, Private Browsing wipe rules, BrowserSecurity.tsx wording of the plain-text history warning (test R5), planning/reports/fidelity/SIGNOFF.md, any non-browser baseline
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test on the browser tests you touch; full npm test + npm run build before the last commit

# Goal
Fix the medium (and cheap low) findings from planning/reports/UIREVIEW-FIX-browser-bar-panels-lock-previews.md. Read that report first. Target board: planning/designs/concept/BrowserV3.png (right side panel card language, toolbar). Owner Browser rules in planning/CURRENT-RULES.md (2026-11-08 15:55) stay: visible Home/Media/Lock, bookmarks bar when bookmarks exist, separate boxes, settings in Security, unlock card when locked, PIN pad kept. Don't remove any feature; reorganise it (Flexible tier, record each decision in planning/design/DESIGN-DECISIONS.md).

## Platform fit
- Reuses: shared Button/Badge/Checkbox/Select/SegmentedControl/IconButton + tokens from src/renderer/src/ui and docs/design-system; SecretPad; the shared Popover/"?" help pattern.
- Registers: browser.media (Media on this page) and browser.home in src/shared/commands.ts, so they show in Ctrl K with Tools menu access.
- Specialised: Browser side-box layout (panel inset + card rows), shared by the Media, Bookmarks, History and Settings boxes through one CSS block.
- Tests: jsdom/unit for the new commands; the harness check for the visual result.
- New shared pattern?: no (if a "side box" card container is needed, add it to the ui library first).

## Checkpoints
1. Panel inset + card rows (review #1): one side-box container gives all four boxes a 12 px inner padding and bordered rounded row cards with even gaps, as in the board's right panel. Done when the 1440 shots show no content within 8 px of the panel edge, and no row touches the scrollbar.
2. Media box (review #2): the filters (All/Video/Audio/Images) are one compact segmented control on one row next to "Scan again" (or "Scan again" becomes an icon button). The "Hide small images" label is short (detail goes in a tooltip). Select-all/clear and the bulk actions sit in one compact row, shown only when it matters (e.g. bulk buttons only when something is selected, or in a footer). Item rows: the title gets the width (1 line, ellipsis + full title on hover), meta on the 2nd line, Download as the row action, and Open as a small icon/secondary button, not an underlined link. Done when: no wrapped filter row and no 2-line titles for "Waves on pebbles"/"Gulls over harbour" at 1440 and 1366.
3. History box (review #3, U3): rows are card rows (title, then host + time on one aligned line, delete as an icon button with tooltip). The 4 "Clear: â€¦" buttons go into one "Clear historyâ€¦" menu button in the box header or footer (same 4 ranges; keep the Settings â€º Security clear too). Done when the list is the first thing under the search field.
4. Settings box (review #4): single-column form (label above field) so no value is truncated at the box width. The popups paragraph and the custom-search explanation move behind a "?" popover or tooltip (owner rule 2026-11-08 02:29). Remove the duplicate "Show bookmarks bar" checkbox from either the Bookmarks box or the Settings box (keep it in Settings + â‹¯ menu + Ctrl+Shift+B; U5). Done when the shot shows the full homepage URL and the full "When the Browser opens" value.
5. Bookmarks box (review #5): the list comes first. "New folder" becomes a small button that reveals the name field. The right-click hint goes behind "?" or a tooltip. Rows use card styling with Edit/Delete as icon buttons. Done when the shot has no hint paragraph and no raw underlined links.
6. Lock controls (U1): make the two locks distinct. The Browser toolbar lock gets the label/tooltip "Lock Browser" and a distinct glyph or a text label at â‰¥1440. Its tooltip names the scope ("Lock Browser: hides pages until PIN"), while the menu-row "Lock" stays the app lock. Done when the two can't be confused in the 1440 and 1366 shots (record the decision).
7. Commands (U2): register browser.media ("Media on this page", toggles the Media box) and browser.home ("Browser home page"). They appear in Ctrl K and under Tools â€º Browser. Add a test that the ids exist with needs ['unlocked']. Done when the test passes.
8. Lows: address-bar star is a plain star glyph (yellow when set; no filled pink square) (#6). The redundant "Browser" label on the locked card goes and the gap between keypad and note is about 16 px (#9, #10). The address field doesn't hold focus + full selection after a page load (#11; verify the cause, fix only if it is the app). The disabled primary button stays readable in light (#12). "Private" toolbar button gets an icon + tooltip with Ctrl+Shift+N (U4). The new-tab sign-in line moves behind "?" (U7). Re-shoot browser-security-mirage.png for help (#13). Check that the "All bookmarks" chip appears in the bar when expected (#8).
9. Evidence: extend planning/app/checks/fix-browser-boxes-shot.mjs to take a size argument (or env). Shoot Media/Bookmarks/History/Settings/locked at 1440x900 AND 1366x768 in mirage, plus Media + Settings + locked in light and hc. Read BrowserV3.png and your shots yourself, fill the element | board | app | fixed/MISSING table in the report, and compose planning/reports/fidelity/browser.png with `npm run fidelity:compose`. Refresh only the browser-* baselines this change touches (state the cause), then run restore-baselines.mjs. Update docs/help/browser/workspace.md + images.
10. Then queue the re-review `planning/queue/3451yi1b-UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review.md` (copy the structure of the UIREVIEW task that produced this file: Status: ready, Model: opus, Agents: claude-opus, Id: UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review, Depends: FIX-FIX-browser-bar-panels-lock-previews-review; its fix file would be 3451yi1b1a). A new review `3451yi1b-UIREVIEW-...` must follow this task.

Commit rule: one commit per checkpoint group (e.g. 1-2, 3-5, 6-7, 8-10), typecheck + touched tests before each, full npm test + build before the last. Subjects end with `(Claude)`.

## Manager decisions (made by the reviewer, 2026-11-08)
- Board MISSING items (Downloads list, Captures, Send to project, tracker/zoom strip) stay MISSING. Don't fake them.
- Bulk "Clear history" keeps all four ranges; it only moves into one menu button. The Security tab copy stays.
- "Show bookmarks bar" stays reachable from Settings, the â‹¯ menu and Ctrl+Shift+B. Only the duplicate checkbox in the Bookmarks box goes.
- Don't change the lock/unlock logic, IPC guards or the history plain-text warning wording.
