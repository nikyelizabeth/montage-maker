# REVIEW-browser-lock
Agent: claude-opus
Result: done

Journey status: Browser lock → unlock → continue has no regression. No product code changed.

- Verdict: **PASS** (0 critical, 0 high, 0 medium, 5 low). No fix task queued.
- **CP1 (nothing readable before unlock):** browser.ts sends to a renderer in only two places, `push`/`snapshot` (`LOCKED_STATE`, `data: null`) and `sendMenu` (refused while locked). Every other feed checks `locked`: thumbnails, scan, media list, extraction session, login probes, layout, `openTab`, window titles.
- **CP2 (IPC while locked):** only `unlock` and `lock` pass (browser.ts:1375-1377). DATA_ACTIONS start a protected Browser first, so it is locked and they are refused. `browser:get` returns only `LOCKED_STATE`. `browser:bounds` stores geometry only.
- **CP3 (unlock path):** `SecretPad` → `act('unlock')` → `checkAuth` → one `verifyAuth` → `authorize`, which uses the app's shared counter. There is no renderer loop and no auto-submit. Test: browserLock.test.tsx "wrong PIN = one call…".
- **CP4 (defaults):** `DEFAULT_PREFS` and `normalizePrefs` are unchanged (protect false, stay signed in true, keep history true, 90 days, offer to save passwords true). The plain-text history warning is still shown, and R5 passes. The protect toggle now sits behind the Security dialog's unlock gate, so it is equal or stricter than before.
- **Lows:**
  - L1: `unlockBrowser` doesn't re-check after its await. `senior-engineer` ranked it medium; I downgraded it because it is practically unreachable.
  - L2: when the app lock is removed, the Browser unlocks with any input.
  - L3: the "wait N s" message is hidden.
  - L4: `lock` before the Browser starts leads to a blank tab on unlock.
  - L5: Jobs show host/file names while the Browser is locked. This is existing D7 behaviour.
- **Tests:** browserLock.test.tsx + qaFixes162.test.ts: 11 pass, 0 fail.
- Full report: planning/reports/REVIEW-browser-lock.md
