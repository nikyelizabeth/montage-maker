# UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image

Agent: Claude
Result: done
Verdict: **FAIL (evidence, medium)** — the code paths exist, but the shots prove only 2 of the 6 surfaces. No product defect was seen; the gap is missing visual proof.

Reviewed: `planning/app/shots/ux-bookmarks-rename-bar-1366.png`, `ux-bookmarks-lock-placeholder-1366.png`, builder report, and a Grep of `src/` (Change image…, `showBrowserPreviewsWhileLocked`). I did not re-run the harness. No concept board exists for this feature.

## Difference table
| Element | Expected | App (as shot) | Difference | Severity |
|---|---|---|---|---|
| Bookmarks bar chip | Renamed title shown, numbered badge | "Renamed Demo" chip with "1" badge, star filled | None | ok |
| Add/rename dialog (star → name) | Dialog with prefilled title, Enter/Esc | Not shown in any shot | No evidence | medium |
| Right-click Rename… / Change image… menu | Menu on chip | Not shown | No evidence (code in BookmarksBar.tsx:149/160, BrowserView.tsx:236/992, HubView.tsx:1175) | medium |
| All bookmarks menu rename | Rename entry | Not shown | No evidence | medium |
| Home bookmark tiles (rename, custom image, placeholders) | Tiles with names, neutral placeholders when locked and pref off | Not shown | No evidence | medium |
| Locked-Browser placeholder shot | Bar/Home placeholders with names visible | Shot is the standard unlock card (PIN pad), which hides everything; placeholders not visible | Filename says placeholder but the shot does not show one | medium |
| Preferences → Browser toggle | "Show bookmark previews while locked", default off | Not shown (code at PreferencesDialog.tsx:224) | No evidence | medium |
| Unlock card | Standard PIN card, no "incognito", no Private Browsing button | Matches CURRENT-RULES | None | ok |

## Usability
| Aspect | Finding |
|---|---|
| Rename entry points | Many (star dialog, bar, All menu, Bookmarks panel, Home tile): discoverable by the report/code; not visible in shots. |
| Star adds then opens name dialog | Fine (manager decision); there is no visual proof of the dialog's focus or placement. |
| Lock placeholders | Pref default OFF is the safe choice (hide over expose). Placeholders are unproven visually. |
| Custom image | "Change image…" has From library / From computer / Reset in code; not shown. |

## CURRENT-RULES check
Private Browsing wording: no violation seen. Pref in Preferences → Browser: matches code. Home tiles are not on the login/lock screen: the lock shot shows none.

## Follow-up
One fix task (evidence only, no behaviour change expected): `planning/queue-b/3481a11c1-FIX-UIREVIEW-UX-bookmarks-rename-lock-previews-custom-image.md`. The review-loop cap applies (one fix round, then queue-hold). I did not queue a second review file since the cap says at most one UIREVIEW + one fix round; the fix task asks the builder to attach the shots to its own report.
