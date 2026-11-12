# UIREVIEW-FIX-browser-boxes-review3 (3451yi1b1b)

Agent: claude-opus
Result: done
Release: 1.6.9
Verdict: **PASS** (0 high, 0 medium, 6 low). Both mediums from the last review are fixed: M1 (homepage buttons) and M2 (open-box state on the toolbar). L1-L5 and L7 are fixed. L6 and L8 are unchanged, and both have a recorded reason. I found no Protected-tier deviation. The new findings are all low and do not need a fix task. Manager sign-off is next.

## Journey status
The Browser journey works in the evidence at 1440x900 and 1366x768. You can browse, open Media, select an item (the Download 1 / Extract & Convert row appears), and use Bookmarks, History and Settings as separate boxes. Locking shows the PIN-pad unlock card with nothing from the Browser behind it, and unlocking returns to the page. No regression found.

## What I read (images opened myself)
- Board: planning/designs/concept/BrowserV3.png
- Side-by-side: planning/reports/fidelity/browser.png
- 1440x900: fix-browser-media-mirage, -media-selected-mirage, -media-light, -bookmarks-mirage, -history-mirage, -settings-mirage, -settings-hc, -settings-light, -locked-mirage, -unlocked-mirage
- 1366x768: fix-browser-media-mirage-1366, -media-hc-1366, -history-mirage-1366, -settings-mirage-1366, -locked-light-1366
- Not opened: the remaining theme variants of the same boxes (-media-hc, -locked-light/-hc at 1440; -media-light-1366, -settings-light/-hc-1366, -locked-mirage/-hc-1366, -bookmarks-mirage-1366, -media-selected-mirage-1366, -unlocked-mirage-1366). The variants I did open show the same layout in each theme.
- Ignored: the stale `fix-browser-*-1440x900.png` files, as the task says.

Standing owner rules:
- Menu row File Edit View Media AI Tools Window Help: OK.
- Video | Music | Music Video tabs: OK.
- AI button in the brand gradient: OK.
- Home, Media and Lock Browser are visible in the toolbar: OK. Lock Browser is icon-only at 1366 (manager decision).
- Bookmarks bar shows with "All bookmarks": OK.
- Bookmarks, History and Settings are separate boxes: OK.
- Locked state shows the PIN-pad unlock card: OK.
- No Private Browsing before unlock: OK.
- No "incognito" wording: OK.
- Help text sits behind "i" tips: OK. The 2-line access-lock note on the lock card is the accepted L8 case.

## Previous findings (UIREVIEW-FIX-FIX-browser-bar-panels-lock-previews-review)
| # | Status | Evidence (shots) |
|---|---|---|
| M1 homepage button styles | fixed | settings-mirage/-hc/-light/-1366: "Save" and "Use..." are both bordered buttons of the same size, clearly buttons in hc, and the presets are in the menu |
| M2 open-box state | fixed | bookmarks/history (1440 + 1366): the open box's icon has an accent border and a tinted fill. settings: "···" has a pink border and a tinted fill. media: the pink Media button gets an inset light ring, which is subtle (see N1) |
| L1 tab × | fixed | the × is small and muted. The active tab keeps its pink border on purpose (selected state) |
| L2 thumbnails | fixed | the 40 px thumbs fill their square with no letterbox |
| L3 Select all / Clear | fixed | both are bordered, including in hc-1366 |
| L4 first card heading | fixed | the first card now has a "Homepage" heading. A later card still has no heading (see N2) |
| L5 Delete all bookmarks | fixed | red danger outline in all three themes |
| L6 Private glyph | justified (unchanged) | eye-slash is kept and the tooltip names it. Recorded in DESIGN-DECISIONS (a new glyph family is out of scope) |
| L7 header height | fixed | the Media/Bookmarks/History/Settings box headers sit on the same baseline (y≈215). "Clear history..." is compact |
| L8 lock card alignment | justified (unchanged) | the shared lock card is not forked for the Browser. Recorded |

## Board vs app (this round)
| # | Element | Board (BrowserV3) | App | Difference | Severity |
|---|---|---|---|---|---|
| N1 | Media button open state | the active panel tab is marked | when the Media box is open, the pink Media button only gains a thin inset ring; the other three box buttons get a clear accent border plus tint | the open state on the primary button is much weaker than on the other box buttons; compare media-mirage with bookmarks-mirage. The tooltip and aria-pressed back it up | low |
| N2 | Settings cards headings | each group has a heading | "Homepage", "Bookmarks", "Popups" and "Media extraction" have headings, but the second card (Search engine / Custom search address / Use custom search) has none | L4 has moved to the search card | low |
| N3 | Media item actions | n/a | the Download icon has a bordered/filled box, but the "open in new tab" icon next to it is bare. This is very visible in hc-1366 | two neighbouring icon actions in different styles | low |
| N4 | "Use..." button | n/a | a menu button with no chevron/caret; the "..." reads like "opens a dialog" | menu affordance (the shared Menu has a caret in other places, e.g. "Browser ▾", "All bookmarks ▾") | low |
| N5 | Unlocked state | n/a | right after unlock, Media shows no count badge and the toolbar/bookmarks row sits about 1-2 px higher than in the other shots | the badge is missing until rescan, which causes a small layout shift. It is honest (no stale count) | low |
| N6 | Tab strip | small ×, favicon squares | small muted ×; active tab has a pink border, no favicon square | selected style kept on purpose | low (accepted) |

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
| Private Browsing info card in the side panel | no Private window in this evidence; the toolbar Private toggle covers it | yes |

## UX check
| # | Finding | Where | Severity |
|---|---|---|---|
| U-a | Duplicate controls: none new. "Show bookmarks bar" is in Settings, the ⋯ menu, Tools › Browser and Ctrl+Shift+B, which are four access points to one command (manager decision) | | ok |
| U-b | Look-alike buttons: "Lock" (app, top-right) and "Lock Browser" (page+padlock glyph, labelled) are distinct. Download vs open icons differ in style (N3) | toolbar, Media box | low (N3) |
| U-c | Priority tiers: Media is the primary pink button; Bookmarks/History are secondary icons; rare actions (Clear history..., Delete all bookmarks, homepage presets) are behind a button, menu or Settings | | ok |
| U-d | Labels/tooltips: "Use..." is a menu without a caret (N4); the eye-slash Private glyph relies on its tooltip (L6) | | low |
| U-e | Ctrl K/registry: browser.media / browser.home were registered last round (builder test output, not re-run here). The pressed state comes from the shared Toolbar `pressedLook`, not a one-off | | ok (not re-run) |
| U-f | Next step obvious: selecting an item shows "Download 1" in pink as the clear next step | Media box | ok |
| U-g | Clutter vs space: the boxes are compact. With one item the Media box leaves the lower panel empty, which is fine | | ok |
| U-h | 1366x768: every box fits; Settings scrolls with a stable gutter; nothing is cut off or overlapping | | ok |
| U-i | Keyboard/focus: no keyboard walk has been shot; aria-pressed is covered by test/browserBoxes.test.tsx (builder output) | | low (untested) |
| U-j | The status bar says "Video Studio · browser-boxes" and the Video tab is highlighted on the Browser page (old U-c) | app chrome, manager decision: out of scope | low (note) |

## Tests
Review only. No product code was changed and I ran no tests (src/ and test/ are Must-not-touch). The builder's numbers, which I did not re-run, are in planning/reports/FIX-browser-boxes-review3.md: targeted 100/100, full npm test 2988 tests / 2987 pass / 0 fail / 1 skipped, build ok.

## Follow-ups
- No fix task was queued, because there are no high or medium findings. N1-N5 are cheap lows that the next Browser task can pick up.
- For the manager (carried from the builder report, not verified here): 32 non-browser qa:ui visual rows fail at 1366x768@100 against HEAD baselines. They need a baseline-cause task before QA-1.6.9.
- Git index on entry: many planning/docs files were already modified or staged (CODEX-TASK.md, CURRENT-RULES.md, qa-ui harness files, shots, the help image browser-view-mirage.png, fix-browser-*-1440x900.png). None are mine and none were committed; I committed with an explicit pathspec only.
