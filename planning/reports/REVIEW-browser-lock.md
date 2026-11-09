# REVIEW-browser-lock — security review of the Browser lock and the settings move

Agent: claude-opus (plus the `senior-engineer` agent on Sonnet for an independent read)
Release: 1.6.9
Result: done
Scope: FIX-browser-bar-panels-lock-previews commits 5d641e4f, e86a9820, 274dd1f7 and the CP4 commit. Review only: no product code changed.

## Journey status
Browser lock → unlock → continue: no regression found. The unlock card and the main-process guards behave as the builder's report says. The existing jsdom/static tests pass (see Tests).

## Verdict
**PASS: 0 critical, 0 high, 0 medium, 5 low.**
- While the Browser is locked, nothing about it is readable or callable except unlock and lock.
- The unlock goes through the app's own verify and its shared attempt counter.
- The settings move kept every default unchanged. The protect toggle is now harder to reach, because it sits behind the Security page.
- No fix task is queued (the task asks for one only on critical/high). The lows are listed below for a later hardening task.

## CP1: nothing readable before unlock (every send path in src/main/browser.ts)
browser.ts sends to a renderer in only two places:

| Send path | What it carries | Locked guard |
|---|---|---|
| `push` → `sendTo(..., 'browser:state', snapshot(w))` (browser.ts:424) | tabs, windows, bookmarks, prefs, history count | `snapshot` returns `LOCKED_STATE` with `data: null` while locked (browser.ts:391). `LOCKED_STATE` is `{locked:true, canProtect, tabs:[], active:null, windows:[]}` (shared/browser.ts:587). `push` sends nothing while the app is locked (browser.ts:416) |
| `sendMenu` → `'browser:menu'` (browser.ts:1077) | right-click results | only reached from `showMenu`/`chooseMenu`, both refused while locked (browser.ts:1083, 1127) |

Other paths that feed or reveal data:

| Path | Guard |
|---|---|
| `browser:get` reply | `snapshot` (browser.ts:1840 → 391). A held reopen runs only when `!locked` (1834) |
| Thumbnail fill (`fillThumbs`) | `stale()` checks `locked` before and after each fetch (browser.ts:969) |
| Media scan (`scanMedia`) | browser.ts:988 and again after the await at 1006 |
| `mediaList` (sidebar list with thumbnails) | `[]` while locked (browser.ts:1026) |
| `mediaPick` → `pickedMedia` | null while locked (browser.ts:1052); `act` refuses first anyway (1377) |
| Extraction session / downloads | `extractionSession` is null while locked (browser.ts:1040); jobs pause on `'locked'` (extract.ts:1034-1037) |
| Login probes / save offer | browser.ts:804, 826, 862, 875 |
| Page placement | `layout` hides every view while locked (browser.ts:436). `openTab` refuses while locked (444) |
| Window titles | `retitle` uses neutral titles while locked (browser.ts:405) |
| Session/windows write | skipped while locked (browser.ts:241, 256) |
| Page events (navigate, title, download) | `lockBrowser` destroys every page view first (`closeBrowserViews`, browser.ts:1290), so no tab is left to emit them |
| Settings › Security › Browser | `prefsGet` and every other data action are refused by `act` while locked (1377). The tab shows only "The Browser is locked…" (BrowserSecurity.tsx:43) |

No gap found.

## CP2: IPC while locked
`resolve` (browser.ts:1822-1829) throws for every Browser IPC while the app is locked (1823). It also throws for any sender that does not host the Browser, except the editor's `newWindow` and DATA_ACTIONS (1827).

| Action / channel | Allowed while the Browser is locked? | Guard |
|---|---|---|
| `browser:do` `unlock` | yes: one checked try | browser.ts:1375 → `unlockBrowser` 1336 |
| `browser:do` `lock` | yes: no-op when already locked | browser.ts:1376, 1286 |
| `browser:do`, any other action: navigation/tab/bookmark/history/media/menu/testMenu/newWindow, and DATA_ACTIONS `prefsGet`, `prefs`, `pwState`, `pwReveal`, `pwReset`, `pwCopy`, `pwDelete`, `pwEdit`, `pwNeverRemove`, `pwDeleteAll`, `signins`, `signOutSite`, `clearHistory`, `clearSiteData` | **no**: `{ok:false, error:'The Browser is locked.'}` | browser.ts:1377 (before the switch) |
| DATA_ACTIONS on a Browser that has not started | a protected Browser is started first, so it is locked and then refused | browser.ts:1845-1850 (then 1242-1245) |
| `browser:get` | returns `LOCKED_STATE` only (reveals `canProtect`, nothing else) | browser.ts:1831-1841 → 391 |
| `browser:bounds` | stores geometry only; `layout` keeps every view hidden while locked | browser.ts:1854-1860 → 436 |

The test `main: only unlock/lock pass while locked; …` (test/browserLock.test.tsx) pins the `act` order.

## CP3: unlock path (one try = one verify)
Call chain:
1. `SecretPad.trySubmit`/Enter → `send` (SecretPad.tsx:60-81). `busy` ref, no loop; there is no auto-submit because `PIN_LENGTH` is undefined (SecretPad.tsx:8, 85).
2. `BrowserUnlock.submit` → `onUnlock` (BrowserView.tsx:68) → `act('unlock', { auth })` (BrowserView.tsx:708).
3. IPC `browser:do` → `act` → `unlockBrowser` (browser.ts:1375 → 1336).
4. `checkAuth` (browser.ts:1323): exactly one `hooks.verify(auth)`. Empty or non-string input counts as a failure without a verify.
5. `hooks.verify` = `verifyAuth` (index.ts:3010 → security.ts:782).
6. `serial(authorize)` (security.ts:743). This is the app's shared counter (`authFailures`/`authBlockedUntil`), logged as `settings-unlock-failed`. A wrong PIN counts once there.

There is no second password store. `browser.ts` keeps its own extra backoff (`failures`/`blockedUntil`, 1319-1330), which can only add waiting.

Existing test: `wrong PIN = one call to the existing Browser unlock, entry cleared and the error shown; the right one unlocks` (test/browserLock.test.tsx:70).

## CP4: defaults before (5d641e4f^) and after (HEAD)
`git diff 5d641e4f^ HEAD -- src/shared/browser.ts` touches only the `barVisible` comment and logic and adds `listOnlyBookmarks`. `DEFAULT_PREFS` and `normalizePrefs` are unchanged.

| Setting | Before | After | Source |
|---|---|---|---|
| protect (Browser starts locked) | false (`=== true`) | false | shared/browser.ts:79, 271 |
| stay signed in (`rememberSignIns`) | true (`!== false`) | true | :78, 270 |
| keep history (`saveHistory`) | true | true | :77, 269 |
| history retention (`historyDays`) | 90 (`DEFAULT_HISTORY_DAYS`) | 90 | :68, 84, 276 |
| offer to save passwords (`offerPasswords`) | true | true | :80, 272 |
| clear on close | no separate pref. `rememberSignIns:false` uses `browser-temp`, which is wiped on close | unchanged (browser.ts:1358) | — |
| "history saved as plain text" warning | in Browser settings | full text in BrowserSecurity.tsx:90; test R5 passes | qaFixes162.test.ts |

The protect toggle used to be in the Browser's own settings box (5d641e4f^ BrowserView.tsx:580), with no Security-page gate. It now sits in the Security dialog, behind its unlock gate when one is set (SecurityDialog.tsx:103, 170). That is equal or stricter. The pre-start `prefs` branch no longer reloads pages that don't exist (browser.ts:1567). When sign-ins are switched back on, it still wipes `browser-temp` (1574).

## Findings (ranked)
No critical, high or medium findings.

| # | Sev | Finding | file:line | Scenario / note |
|---|---|---|---|---|
| L1 | low | `unlockBrowser` doesn't re-check `locked`/`appLocked()` after `await checkAuth` | browser.ts:1338-1346 | The app locks while a correct Browser unlock is in flight → after `forgetBrowser`, the continuation could `load()` (no key, so `emptyData` gets cached) and `openTab` the homepage behind the app lock. Practically unreachable: `authorize` fails once `dataKey` is dropped (security.ts:751), and the steps after verify run without yielding to other events. The `senior-engineer` agent ranked it medium; I downgraded it after tracing that. Hardening: after the await, `if (!locked \|\| hooks?.appLocked()) return {ok:false}`, and add `appLocked()` to `openTab`'s guard |
| L2 | low | When the lock is removed, the Browser unlocks with any input | browser.ts:1324 | If the app PIN/password is removed while the Browser is locked, `checkAuth` returns null. Removing the PIN itself needs `authorize`, so nothing new is gained. Hardening: clear `locked` when the app lock is removed |
| L3 | low | The wait message is hidden | browser.ts:1327-1330, security.ts:782 | `verifyAuth` returns a boolean, so during the shared backoff the card says "not right" instead of "wait N s". The local counter also counts blocked tries |
| L4 | low | `lock` before the Browser has started | browser.ts:1284-1296 | Only reachable through IPC (the UI shows Lock after `browser:get`). `held` is then empty, so unlock opens a blank tab instead of the homepage or restored session. Nothing is lost on disk (flush is skipped while locked) |
| L5 | low (existing D7 behaviour, not in these commits) | Jobs paused by a Browser lock keep their brief (`title` with host, file `name`) | extract.ts:1079, 1092, 1209 | The Jobs page can show a host/file name while the Browser is locked. Jobs has its own section lock. This is not a Browser-lock regression |

Checked and fine:
- Concurrent lock during an unlock (`lockBrowser` returns early).
- `act` awaits `load()` after the lock check (`load` is cached, and the secret actions also need `checkAuth`).
- The decoy profile: `authorize` refuses there, so a decoy Browser can't be unlocked with real credentials.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/browserLock.test.tsx test/qaFixes162.test.ts`:
```
✔ a locked Browser shows the unlock card only: no tabs, address, bookmarks, history or media in the DOM
✔ wrong PIN = one call to the existing Browser unlock, entry cleared and the error shown; the right one unlocks
✔ Settings > Security > Browser: says the Browser is locked and shows none of its data while it is
✔ the Browser settings box keeps browsing preferences only and links to Security settings
✔ main: only unlock/lock pass while locked; Security-page data actions never start pages but a protected Browser starts locked first
✔ R1 … R6 (6 pass)
ℹ tests 11  ℹ pass 11  ℹ fail 0
```
No code changed, so I did not run typecheck, the full suite or the build again.

## Follow-ups
- No fix task: there are no critical/high findings. L1–L4 are a candidate hardening task for after 1.6.9 (one small change in browser.ts plus a test of the order with a fake `verify`). L5 belongs to the Jobs/extraction privacy area.
- Note (UI, not security): the owner rule (15:48 PT) wants PIN auto-enter at full length. It stays off because the PIN length is not stored (`PIN_LENGTH` undefined). That is already a recorded builder decision.

## Deviations
- At entry, CURRENT-RULES.md, planning/app/checks/*, many planning/app/shots/* and the runner's CODEX-LOG line were already dirty. I did not commit them, except CODEX-TASK.md (runner promotion plus my Status) and CODEX-LOG.md (the runner line plus mine), as earlier tasks did.
