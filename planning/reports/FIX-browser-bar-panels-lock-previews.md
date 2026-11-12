# FIX-browser-bar-panels-lock-previews — report

Agent: claude-opus
Result: done
Release: 1.6.9

## Journey status
Browser journey (open Browser → browse → find media → save to Library; lock → unlock → continue) works end to end in the built app. No stage regressed: the harness check below locked the Browser, unlocked it through the card's keypad, and the tab came back (`unlock: { locked: false, tabs: 1 }`).

## What and why (owner 2026-11-08 15:55 PT)
| # | Owner item | Done | Root cause / note |
|---|---|---|---|
| 1 | Previews don't always work | CP1 5d641e4f | Every rescan bumped `tab.media.gen`, so in-flight thumbnail fetches in `fillThumbs` (src/main/browser.ts) were dropped on busy pages. Now there's a per-page cache + page generation. Transparent pictures are drawn on white and flat frames are refused. Items without a preview get a kind icon with the reason on hover ("No preview: …"), never a blank box. |
| 2 | Bookmark bar is gone | CP1 5d641e4f | `barVisible` (src/shared/browser.ts:386) needed a bookmark marked "on the bar", but star and older bookmarks are list-only. Now the bar shows whenever there is a bookmark (unless hidden). Added an "All bookmarks" menu, the star adds to the bar, and Ctrl+Shift+B toggles the bar. |
| 3 | Home + Media toolbar buttons; Media not in bookmarks | CP2 e86a9820 | Home sits next to Reload. Media is a primary button with a found-items count. Media is its own box, no longer a tab next to Bookmarks. |
| 4 | History and settings their own box | CP2 e86a9820 | Bookmarks, Media, History and Browser settings are separate boxes with close buttons (no shared tab strip). |
| 5 | Lock in the Browser; settings in Security; unlock card | CP3 274dd1f7 | Lock button in the toolbar. Settings › Security › Browser holds the lock, sign-ins, history, saved passwords and clearing. A locked Browser shows the shared SecretPad card (PIN pad / password) and nothing else. |
| CP4 | Shots, help, polish, tests | this commit | Media count badge was pink-on-pink (unreadable) → `.ui-btn-primary .ui-badge { color: inherit }` (ui.css). Restored the full "history is saved as plain text when encryption is off" warning that CP3 had shortened (security wording; test R5 now points at BrowserSecurity.tsx). Previous-session polish committed: Bookmarks section in Browser settings, the All bookmarks chip and the Security clear buttons use the shared Button, the box close button clears the scrollbar, button rows wrap, the locked card gets the brand-gradient tokens, and the in-app help topics are updated. |

## Tests and checks (real output)
- `npm run typecheck`: clean (no output).
- `npm test`: **tests 2984, pass 2983, fail 0, skipped 1**. The first run had 1 failure, `R5: the history setting says plainly when it is not encrypted` (test/qaFixes162.test.ts:41, `assert.ok(v.includes('saved as plain text'))`). It was caused by CP3 shortening the warning. I restored the wording; `qaFixes162.test.ts` 6/6 pass.
- `npm run build`: ok (electron-vite, renderer 565 modules).
- Harness `planning/app/checks/fix-browser-boxes-shot.mjs` (1440x900, built app, isolated data):
  - bookmarks bar chips: 2
  - Media box: 3 items, 3 real previews, 0 placeholders, 0 blank
  - Bookmarks / History / Browser settings each open as their own box (aria-label "Bookmarks", "Browsing history", "Browser settings")
  - locked: `{ locked: true, tabs: 0, side: false, page: false, keypad: true }` (nothing of the Browser in the DOM)
  - unlock via keypad 7391 + Enter: `{ locked: false, tabs: 1 }`
- `npm run qa:ui -- --matrix=pr --only=1366x768@100`: the first run had 35 visual fails across all screens (home, library, jobs, settings, …). Cause: committed baselines predate the owner chrome decisions (menu row, Music Video rename, Split/Convert/Jobs in the nav; one baseline has a stray Media Player popup). With `--update-baselines` the result was **PASS (pass 202, fail 0, untested 5)**. **Only browser-{mirage,light,hc}-1366x768@100 were committed** (cause: Browser toolbar Home/Media/Bookmarks/History/Lock buttons + menu row). Every other rewritten baseline was restored with restore-baselines.mjs. The stale non-Browser baselines are 3451yz's job (UX-rename-baseline-signoff).

## Screenshots
planning/app/shots/:
- fix-browser-media-{mirage,light,hc}.png
- fix-browser-bookmarks-mirage.png
- fix-browser-history-mirage.png
- fix-browser-settings-mirage.png
- fix-browser-locked-{mirage,light,hc}.png
- fix-browser-unlocked-mirage.png

Side-by-side: planning/reports/fidelity/browser.png (BrowserV3 | app).

Help: docs/help/browser/workspace.md updated. New images: browser-media-mirage, browser-settings-mirage, browser-locked-mirage/light, browser-security-mirage. The security image comes from the previous session and still shows the short history hint; the text is now the full warning.

## Board vs app (read BrowserV3.png and fix-browser-media-mirage.png)
| Element | Board (BrowserV3) | App | Status |
|---|---|---|---|
| Top chrome | "Browser studio" pill, project, Search, Send to project, Downloads 3 | menu row + page selector "Browser" + project + AI | owner chrome rules supersede board (menu row, AI button) |
| Tab strip | 4 tabs with favicon colours + Private tab | tabs with dot, + new tab | same structure; Flexible |
| Address bar | padlock, https, Private Browsing badge, star | ○/🔒, address, Private Browsing badge (in Private windows), star | match |
| Toolbar right | Save to Library, ⬇ 2, ⋯ | Media (count), Bookmarks, History, Private, Lock, ⋯ | owner rule 15:55 (Media/Lock visible) — fixed |
| Bookmarks bar | none | shown when there are bookmarks | owner rule 15:55 |
| Right side | Downloads / Captures / Bookmarks tabs | separate boxes: Media, Bookmarks, History, Browser settings | owner rule 15:55 (separate boxes). Downloads list: MISSING here — downloads progress lives in Jobs (existing). Captures: MISSING — no Browser capture feature |
| Page right-click "Send to project" | submenu with projects | existing menu: Download to Library…, Extract & Convert… | MISSING: Send to project (no backing feature) |
| Status strip "trackers blocked 12 · Zoom 100%" | yes | none | MISSING: no tracker blocking or page zoom (help says so) |
| Private Browsing card | bottom of side panel | shown in Private windows (browser-private-card) | match (not in these shots: normal window) |
| Media previews | n/a | real thumbnails, or a kind icon with the reason | fixed |
| Media count badge | n/a | was unreadable pink-on-pink, now readable | fixed this session |

## Deviations / decisions
- Codex decision: the Browser unlock card does not auto-submit at 4 digits, because PIN length isn't stored. This matches the lock screen (`PIN_LENGTH` undefined in SecretPad.tsx:8). Enter/tick submits.
- Baselines: only the Browser rows refreshed (see above). I didn't refresh unrelated stale rows to make them pass.
- planning/reports/fidelity/SIGNOFF.md and docs/help/browser/images/browser-view-mirage.png were dirty before this session (manager/other). Not committed.

## Follow-ups
- planning/queue/3451yib-REVIEW-browser-lock.md (security review: nothing readable before unlock, no IPC while locked except unlock, defaults not weakened).
- planning/queue/3451yi1-UIREVIEW-FIX-browser-bar-panels-lock-previews.md (already queued; UI review).
- 1366 baselines for home/library/jobs/settings/etc. are stale vs the owner chrome → 3451yz (already queued).
