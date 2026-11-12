# UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review (3451yi1b)

Agent: claude-opus
Result: done
Release: 1.6.9
Verdict: **FAIL** (0 high, 2 medium, 8 low). The fix work in 3451yi1a solved all 7 medium findings from the first review. Two new medium findings remain: the homepage buttons in the Settings box mix two button styles, and the toolbar box buttons show no "open" state. Fix task: planning/queue/3451yi1b1a-FIX-browser-boxes-review3.md (it must queue re-review 3451yi1b1b).

## Journey status
The Browser journey works in the evidence. You can browse, open Media, pick items and download them (the bulk row appears when an item is selected). Bookmarks, History and Settings each open as their own box. Lock shows the PIN-pad card at both sizes and in all three themes, and nothing from the Browser shows behind it. No functional regression found.

## What I read (images opened myself)
- Board: planning/designs/concept/BrowserV3.png
- Side-by-side: planning/reports/fidelity/browser.png
- 1440x900: fix-browser-media-mirage, -media-selected-mirage, -media-light, -bookmarks-mirage, -history-mirage, -settings-mirage, -settings-hc, -locked-mirage
- 1366x768: fix-browser-media-mirage-1366, -media-hc-1366, -history-mirage-1366, -settings-mirage-1366, -locked-light-1366
- Not opened: the remaining light/hc variants of the same boxes (-media-hc, -settings-light, -locked-hc, -locked-mirage-1366, -bookmarks-mirage-1366, -unlocked-mirage-1366). The theme variants I did open show the same layout. The `*-1440x900.png` files are stale shots from an older run that were never committed (see the builder's report); I did not use them.

Standing owner rules:
- Menu row File Edit View Media AI Tools Window Help: OK.
- Video | Music | Music Video tabs: OK.
- AI button in the brand gradient: OK.
- Home, Media and Lock Browser buttons are visible in the toolbar: OK.
- The bookmarks bar shows, with an "All bookmarks" chip: OK.
- Bookmarks, History and Settings are separate boxes: OK.
- Locked state shows the unlock card with the PIN pad: OK.
- No Private Browsing before unlock: OK.
- "Private" wording, never "incognito": OK.
- Help text sits behind "i" tips: OK (the 2-line access-lock note on the locked card is acceptable, see L8).

## Previous findings (UIREVIEW-FIX-browser-bar-panels-lock-previews)
| # | Status | Evidence |
|---|---|---|
| 1 Panel inset | fixed | 12-13 px inset, card rows, gap before the scrollbar (all shots) |
| 2 Media box | fixed | one segmented filter row + rescan icon, short "Hide small images", 1-line titles, icon actions; bulk row only on selection |
| 3 History | fixed | card rows, bin icons, one "Clear history..." button, list directly under the search field |
| 4 Settings | fixed | single column; homepage URL and "Open the homepage" are shown in full; "i" tips; but see M1 |
| 5 Bookmarks | fixed | list first, new-folder icon, edit/delete icons, hint behind "i" |
| 6 Star | fixed | plain yellow star |
| 7 Tab close × | not fixed (low, carried as L1) | the × is still large, and the active tab has a pink border |
| 8 All bookmarks | fixed | chip shown at both sizes |
| 9 Locked "Browser" label | fixed | label is gone |
| 10 Locked spacing | fixed | note sits about 16 px under the keypad |
| 11 Address focus | fixed | no selection or focus ring in the shots |
| 12 Disabled light | fixed | the disabled block is gone |
| 13 Security help image | fixed (per builder; image not opened) | |
| U1 Look-alike locks | fixed | Lock Browser has a page+padlock glyph and a text label at 1440, a different glyph from the app padlock "Lock" |
| U2 Ctrl K Media/Home | fixed | browser.media / browser.home registered (builder test output) |
| U3 Rare actions first | fixed | |
| U4 Private icon | fixed (see L6) | |
| U5 Duplicate bar checkbox | fixed | checkbox only in Settings now |
| U6 1366 boxes | fixed | shots exist; nothing is cut off or overlapping |
| U7 New-tab sign-in line | fixed (per builder; baseline) | |

## Board vs app (this round)
| # | Element | Board (BrowserV3) | App | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Settings box: homepage actions | Card buttons share one consistent bordered style | "Save" and "Use current page" are bordered buttons. "Use Google" and "Use blank page" sit in the same group with no border and read as plain text, even in hc (settings-hc). That is four buttons for one field in two different styles. | Mixed button styles in one group; the borderless pair does not look clickable in hc | medium |
| M2 | Toolbar box buttons show no "open" state | The board's panel tabs mark the active panel | With Bookmarks or History open, their toolbar icons look the same as when closed (compare the bookmarks/history shots with the media shot). With Settings open, the ⋯ button only has a focus ring. Nothing on the toolbar tells you which box is open, or that clicking the button again closes it. | Selected/active state missing (owner rule: every state must work) | medium |
| L1 | Tab strip | small ×, favicon squares | large ×; pink-bordered active tab | carried from #7 | low |
| L2 | Media item thumbnails | n/a | the preview sits inside a black letterbox frame (black bars above and below) | the thumbnail should fill (cover) its frame | low |
| L3 | Media "Select all" / "Clear" | n/a | borderless text buttons; in hc they look like labels | same family as M1; use the shared ghost/secondary style that has hc affordance | low |
| L4 | Settings first card | each group has a heading | the Homepage/"When the Browser opens" card has no group heading, while Bookmarks/Popups/Media extraction do | inconsistent | low |
| L5 | "Delete all bookmarks" | n/a | plain secondary button | destructive: should use danger styling (with a confirm step if it has none) | low |
| L6 | Private toolbar icon | n/a | an eye-with-slash, which commonly means "hide" | tooltip covers it; consider the shared private/mask glyph | low |
| L7 | History header | n/a | the "Clear history..." button makes this header taller than the other box headers (title baseline shifts) | header height differs | low |
| L8 | Locked card | n/a | title left-aligned while the PIN dots, keypad and note are centred; 2-line note | alignment | low |

## MISSING with stated reason (not failures)
| Element | Reason | Accepted |
|---|---|---|
| Downloads list + progress, "⬇ 2" | progress lives in Jobs | yes |
| Captures tab | no capture feature | yes |
| Right-click "Send to project" | no backing feature | yes |
| Status strip trackers/zoom | no feature (honest UI) | yes |
| Top bar "Browser studio", Send to project, Downloads 3 | owner chrome rules | yes |
| "Save to Library" | replaced by Media (owner 15:55) + per-item Download | yes |
| Downloads/Captures/Bookmarks panel tabs | separate boxes (owner 15:55) | yes |

## UX check
| # | Finding | Where | Severity |
|---|---|---|---|
| U-a | Which box is open is not shown on the toolbar (= M2); the toggle behaviour is not discoverable | toolbar | medium |
| U-b | Four homepage buttons in two styles (= M1). The usual pattern is one field plus Save, with the presets in a small menu ("Use current page / Google / blank"). | Settings | medium (counted in M1) |
| U-c | The status bar says "Video Studio · browser-boxes" and the "Video" tab is highlighted while you are on the Browser page | app chrome, outside this screen's task | low (note for the manager) |
| U-d | 1366x768: all boxes fit; Lock Browser is icon-only (manager decision); the Settings box scrolls with a stable gutter | | ok |
| U-e | Keyboard walk of the boxes has not been shot | | low (untested) |
| U-f | Priority tiers: Media is the primary pink button; rare actions (clear history, delete all bookmarks, folder) are behind menus or in Settings | | ok |

## Tests
Review only. Product code not changed and no tests run (src/ and test/ are Must-not-touch). The builder's numbers, which I did not re-run, are in planning/reports/FIX-FIX-browser-bar-panels-lock-previews-review.md.

## Follow-ups
- planning/queue/3451yi1b1a-FIX-browser-boxes-review3.md (M1, M2 + cheap lows L1-L5, L7). Its last checkpoint queues re-review 3451yi1b1b.
- Git index on entry: 19 files (docs/help/browser/images/browser-view-mirage.png, planning/app/shots/fix-browser-*-1440x900.png) were already staged, as the builder reported. They are not mine and were not committed: I committed with explicit pathspecs only.
