# UIREVIEW-UX-username-account-menu

Agent: Claude
Result: done
Verdict: PASS (no high/medium differences; low notes only)

Reviewed from the builder report and the two app shots (both Read). No product code touched, no re-shoot (not needed). Flexible area, no board.

## Difference table
| element | expected | app | difference | severity |
|---|---|---|---|---|
| Trigger (avatar + name) on Home bar | avatar + username, accent token | Round "T" avatar in brand pink, "Tester", tooltip "Tester"; Mirage and Light both use the accent | none | - |
| Menu header | avatar + name | Light shot: avatar + "Tester" header | none | - |
| Menu items | Preferences, Security, Save and exit, Switch profile | All four, in that order | none | - |
| Hover/active row | visible highlight | Preferences row highlighted in accent (Light) | none | - |
| Mirage open state | menu shown | Mirage shot shows the trigger focused with tooltip, menu closed | Evidence gap only: dark-theme open menu not pictured. Light-theme shot proves layout and the Mirage trigger renders fine | low |
| Lock button next to the account trigger | one clear route to lock | "Lock" button and "Switch profile" (= security.lockNow) both lock | Two access points to one command; allowed by the one-command rule (same registry id), but "Switch profile" is not obviously the same as "Lock" | low |
| Menu rows | priority tier, shortcuts visible | Plain text rows, no icons or shortcut hints | Secondary tier is fine; Preferences/Security shortcuts not shown | low |
| Guest / locked behaviour | Security disabled for guest; locked goes to login | Per builder report and tests (uxUsernameAccountMenu.test.ts); not pictured | not visually verified | low |
| Hidden profiles | never listed | Menu has fixed actions only, no profile list; Switch profile goes to the existing lock screen (peekVisible only) | none | - |
| Registry / Ctrl K | commands registered | prefs.open, security.open, security.lockNow, account.saveAndExit per report; commands.test 49/49 pass (builder output) | none | - |
| 1366 width / keyboard focus | usable | Not shot at 1366. At 1440 the trigger fits in the bar with Lock, AI, Customize and search; trigger shows a focus ring | 1366 unverified | low |
| Studio header copy | same control | Not pictured; builder report says wired next to Lock | not verified visually | low |

## Notes for the polish backlog (not a fix task, per review-loop cap)
- Add a dark-theme open-menu shot, a guest shot and a 1366 shot to the harness check.
- Consider relabelling "Switch profile" or giving it a lock icon so it reads as the same action as Lock.

No fix task is queued, so no follow-up review is required.
