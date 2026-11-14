# UIREVIEW-R14-maintenance-center-mount

Agent: Claude
Reviewer: independent (did not build). Evidence read: SettingsV1.png, planning/app/shots/maintenance-centre-mirage-1366x768.png (identical to docs/help image), MaintenancePanel.tsx (lines 95-306), R14-maintenance-center-mount.md. No new shot taken (the existing shot only shows the Health card, so the Repair section was judged from source).

## Verdict: FAIL (2 medium, 3 low). One fix task queued: 3685m1a.

## Difference table (vs SettingsV1 shell/section pattern)
| Element | Board | App | Result |
|---|---|---|---|
| Left nav list + search | search + plain list, active row highlighted | same; Maintenance is a row between Storage & cache and Shortcuts, active row tinted | OK |
| Section header | title + one-line description | "Maintenance" + one-line description | OK |
| Content container | flat rows on one panel | Cards with uppercase "HEALTH" subhead | Acceptable (Card is the shared control) |
| Row pattern (label left, control right) | label+hint left, control right | Health storage table has label left / size right; buttons ("Refresh", "Open report") are left-aligned, stacked, ghost-looking | Low: control placement differs from board |
| Copy tone | short, user-facing | Health intro cites "`npm run maint:check`" and the card dumps raw report headings ("## Build / iteration metrics", "## Retirement candidates (oneoff, retire-after published)") | MEDIUM: developer text shown to end users |
| Primary actions visible at 1366x768 | n/a | Repair card (the only destructive actions) is entirely below the fold; first screen is read-only health | MEDIUM |

## Usability table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | None found. Refresh and Open report appear once. | OK |
| Priority tier | Repairs (Secondary/Advanced) sit under a long Primary-looking health dump; report excerpt (Rare/dev) takes the top of the screen. Reorder: status summary, Repair, then "Details". | MEDIUM |
| Labels | "Latest maint report", "Security rows: 0; patch: 1; minor: 3; major: 1" are developer jargon with no explanation for users | LOW |
| Confirm-before-delete | Good: every repair opens an alertdialog with the action name, summary, "cannot be undone" and Confirm (danger, autoFocus) / Cancel. Weakness: the confirm box and the result message render BELOW the repair list. At 1366x768 the Repair list is already below the fold, so the result ("Cleared.") may be off-screen after Confirm with no visible feedback beyond the button's "Working…" text. | LOW (feedback), see fix |
| Ctrl K / settings search | `prefs.maintenance` command registered (per builder report, harness PASS); settings search keyword coverage not verified here | LOW, unverified |
| Keyboard / focus | Confirm uses autoFocus and role=alertdialog (good). Cancel does not return focus to the repair button that opened it; Escape handling for the confirm box not observed in source. | LOW |
| 1366x768 | Dialog scrolls inside its own scrollbar; shell is fine. The long health content is the problem (above). | MEDIUM (same as the fold item) |

## Required fixes (queued as 3685m1a)
1. Move user-facing status and the Repair card above the developer report. Put "Latest maint report" and the raw excerpt in a collapsed "Developer details" section (closed by default, hide `npm run` wording from the intro).
2. Render the confirm box and result message directly beside or under the chosen action (or scroll them into view), so feedback is visible at 1366x768.
3. Low items if cheap: return focus to the triggering button on Cancel; Escape cancels the confirm; plain-language labels for the report counts.

No product code was changed in this review. SIGNOFF is manager-only.

Result: done (verdict FAIL, fix task queued; a follow-up UIREVIEW is queued with it per the rules, limited to one fix round)
