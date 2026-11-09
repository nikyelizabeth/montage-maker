# UIREVIEW-FIX-browser-bar-panels-lock-previews

Agent: claude-opus
Result: done
Release: 1.6.9
Verdict: **FAIL**: 0 high, 7 medium, 9 low. Fix task 3451yi1a is queued. It must queue re-review 3451yi1b.

## Journey status
Browser journey (browse → find media → download; lock → unlock) is intact in the builder's evidence: 3/3 real previews, separate boxes, locked DOM empty, keypad unlock reopens the tab. This review found no functional regression. The findings are visual and usability problems in the side boxes, the toolbar and the locked card.

## What I read (images opened myself)
- Board: planning/designs/concept/BrowserV3.png
- App 1440x900: planning/app/shots/fix-browser-media-{mirage,light,hc}.png, fix-browser-bookmarks-mirage.png, fix-browser-history-mirage.png, fix-browser-settings-mirage.png, fix-browser-locked-{mirage,light,hc}.png
- App 1366x768: test/ui/baselines/browser-mirage-1366x768@100.png (new tab, no box open)
- Settings › Security › Browser: docs/help/browser/images/browser-security-mirage.png
- Command registry: src/shared/commands.ts:68-75,105

Not available: no 1366x768 shot with a box open (Media, Bookmarks, History or Settings) and no light/hc shots of the boxes. planning/app/checks/fix-browser-boxes-shot.mjs hard-codes 1440x900 (line 22), and this review may not edit checks. Small-window use of the boxes is therefore **untested**; the fix task must shoot it.

Standing owner rules checked:
- Menu row File Edit View Media AI Tools Window Help: OK.
- Video | Music | Music Video tabs: OK.
- AI button in the brand gradient: OK.
- No export on the Browser page, so no estimate chip is needed: OK.
- Home, Media and Lock buttons are visible in the toolbar: OK.
- The bookmarks bar shows when there are bookmarks: OK.
- Bookmarks, History and Settings are separate boxes: OK.
- Browser lock settings are in Settings › Security › Browser: OK.
- A locked Browser shows the unlock card and nothing else: OK.
- PIN pad kept: OK.
- "Private Browsing" wording, never "incognito": OK.

## Board vs app
| # | Element | Board (BrowserV3) | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Side panel inset | Content sits in rounded, bordered cards about 12 px inside the panel edge, with even gaps | Every box (Media, Bookmarks, History, Settings) has its heading, inputs and rows flush against the panel's left edge (about 4 px). Rows run into the right edge or the scrollbar. | Panel padding/card inset missing | medium |
| 2 | Media box layout | Clean list cards: title, one meta line, a thin progress bar | Filter buttons wrap (Images alone on a 2nd row). The checkbox label "Hide small images (icons, spacers, tracking pixels)" takes 2 lines. Select all/Clear/0 selected sits on its own row. Download selected and Extract & Convert selected are full-height disabled blocks. Item titles wrap to 2 lines ("Waves on / pebbles"), with a Download button and an underlined "Open" stacked at the right. | Cramped; doesn't read like the board's card list. Filters should be one compact segmented row; the item title needs the width. | medium |
| 3 | History box | (board has no history; same card language as #1) | Rows are underlined links + time + "Delete" link. The time sits about 4 px above the link baseline. 4 "Clear: …" buttons in 2 rows sit above the list. | Misaligned rows, raw-link styling, rare destructive actions shown first (see UX table) | medium |
| 4 | Settings box | (n/a) | Two-column label/field layout in about 290 px. The Homepage field truncates ("https://www.google.c"). The "When the Browser opens" select truncates ("Open the homepa"). The "Custom search address…" label wraps to 3 lines. A 4-line paragraph explains popups. | Form too narrow for 2 columns; truncated values; explanation paragraph (owner rule 2026-11-08 02:29: no explanation paragraphs in the working UI) | medium |
| 5 | Bookmarks box | (board "Bookmarks" tab in the same card style) | An always-visible "New folder name / Add folder" row sits above the list. The bookmark is an underlined link with a "≡" glyph and Edit/Delete links. The hint paragraph "Right-click a bookmark to show it on the bar (≡) or keep it in this list only." is always shown. | Secondary action shown first; hint paragraph against the owner rule; raw-link rows | medium |
| 6 | Address-bar star | Plain yellow star at the field end | Star in a pink-bordered filled square | Heavier than the board; reads like a button inside the field | low |
| 7 | Tab strip | Tabs with coloured favicon squares, small × | Tab with a dot, large X, pink border on the active tab | Flexible-tier; close X looks oversized next to the board | low |
| 8 | Bookmarks bar chip | n/a (owner rule) | One chip with a numeric "1" badge as the favicon. The builder reports 2 chips + "All bookmarks", but the 1440 shots show 1 chip and no "All bookmarks" (it shows in the older help shot only). | Evidence differs from the report; check that "All bookmarks" appears when expected | low |
| 9 | Locked card header | n/a (owner: standard unlock card) | "The Browser is locked" + a grey "Browser" label top-right (repeats the title) | Redundant label | low |
| 10 | Locked card spacing | n/a | About 45 px empty band between the keypad and the 2-line note | Loose bottom spacing (same issue fixed on the lock screen in 3451yh1a) | low |
| 11 | Address field in shots | n/a | The whole URL is shown selected with a pink focus ring in the media/bookmarks/history shots | Probably harness focus, but on load the field should not hold focus + selection over the page. Verify. | low |
| 12 | Disabled "Download selected" (light) | n/a | Pale pink block with white text, hard to read | Disabled contrast in light theme | low |
| 13 | Security help image | n/a | docs/help/browser/images/browser-security-mirage.png still shows the short history hint (the builder says so) | Stale help shot | low |

## MISSING with stated reason (not failures)
| Element | Board | Builder's reason | Accepted? |
|---|---|---|---|
| Downloads list in side panel + "⬇ 2" chip | yes | Download progress lives in Jobs | yes (Flexible; recorded) |
| Captures tab | yes | No Browser capture feature | yes |
| Right-click "Send to project" submenu | yes | No backing feature | yes |
| Status strip "trackers blocked 12 · Zoom 100%" | yes | No tracker blocking or page zoom | yes (honest UI) |
| Top bar "Browser studio" pill, Send to project, Downloads 3 | yes | Owner chrome rules (menu row, page selector, AI) supersede | yes |
| "Save to Library" primary button | yes | Replaced by Media (owner 15:55) + per-item Download | yes |

## UX check (owner philosophy 2026-11-08)
| # | Finding | Where | Severity |
|---|---|---|---|
| U1 | Two look-alike "Lock" controls on screen at once: "Lock" (app lock, text + padlock) in the menu row, and an icon-only padlock (Lock Browser) in the Browser toolbar. Same glyph, different scope. | menu row top-right / toolbar | medium |
| U2 | No Ctrl K command for "Media on this page" (the primary Browser action, shown as the pink button) or for Home. Bookmarks, History, Settings, Lock and bookmarks bar are registered (commands.ts:71-75). | src/shared/commands.ts | medium |
| U3 | Wrong priority tier: History shows 4 destructive "Clear" buttons above the list, and the same clearing also lives in Settings › Security › Browser. In Bookmarks, "Add folder" sits above the list. Rare/Advanced actions should go behind a "Clear…" menu or the box footer. | History, Bookmarks boxes | medium (counted in #3/#5) |
| U4 | "Private" is a text-only button between icon-only buttons; its meaning (opens a new private window) is not shown. It needs an icon + tooltip with a shortcut (Ctrl+Shift+N). | toolbar | low |
| U5 | "Show bookmarks bar" is on screen as a checkbox in both the Bookmarks box and the Settings box (plus the ⋯ menu and Ctrl+Shift+B). Several access points are fine, but two checkboxes in two boxes is duplication. Keep it in Settings + the menu. | boxes | low |
| U6 | Small window (1366x768) with a box open: untested (no shot). | — | untested |
| U7 | The new tab page carries a long line "Some sites (for example ones that use passkeys…) will not let you sign in here…" (1366 baseline). Help-text rule: move it behind "?" or show it once. | new tab | low |

Keyboard/focus: the PIN pad has a visible focus ring on the dots field. Box close buttons are reachable (aria labels confirmed in the builder's harness). Keyboard walk not shot: low, follow-up only.

## Tests
No product code changed; no tests run (review-only task, Must-not-touch src/test).

## Follow-ups
- planning/queue/3451yi1a-FIX-FIX-browser-bar-panels-lock-previews-review.md (fixes #1-#5, U1-U3, plus the lows that are cheap)
- Re-review 3451yi1b-UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review: the fix task's checkpoint 10 queues it, because this task's Owns allows one queue file only.
