# D4 design: isolated Browser (spec §§1–5, 7)

Scope: Browser tab with tabs, address bar, back/forward/reload/stop/home, bookmarks (folders, search), homepage and startup, popup blocking with exceptions, history/sign-in preferences with separate clear actions, and a Browser lock built on the existing PIN/password. Not in D4: saved passwords and remembered-session management beyond cookies (D5), "Media on this page" (D6), Extract (D7), pop-out Browser window (deferred, see below).

## 1. Isolation
- Each tab is a `WebContentsView` (`main/browser.ts`, the only file allowed to make one; `test/windows.test.ts` scans for it) attached to the editor window. `webPreferences`: `sandbox`, `contextIsolation`, `nodeIntegration:false`, `webSecurity`, `devTools:false`, **no preload**, and `session` = a dedicated partition. These web contents are never in the window registry, so `guardedHandle` refuses them (unknown window) and the preload API does not exist in them.
- Session: `persist:browser` (kept inside the data folder, `Partitions/browser`, per profile later) or the in-memory `browser-temp` when "Stay signed in" is off. Neither is the default session, where `media://` is registered, so pages can never fetch app media. A `webRequest` filter cancels every request whose scheme is not http(s)/ws(s)/data/blob (no `file:`, `media:`, etc., in any frame or sub-request). `will-navigate`, `will-redirect` and `will-frame-navigate` refuse non-web addresses. Addresses with credentials are refused.
- Permissions: every request and check is refused (`setPermissionRequestHandler/CheckHandler`, devices, display capture); refused ones are listed on the tab ("This page asked for notifications…"). Downloads are cancelled until D7 provides the validated path.
- User agent has the Electron/app tokens removed so sites do not reject sign-in outright.
- The renderer draws the toolbar and reports the rectangle the page fills (`browser:bounds`); the main process positions the active view (scaled by the window zoom) and hides it whenever a dialog or menu is open, the tab is not showing, the tab is blank/failed, or the Browser is locked.

## 2. State and IPC
- Editor only: `browser:get` (snapshot), `browser:do` (one action switch), `browser:bounds`. Push channel `browser:state` (delivery `editor`). All refuse while the app is locked. A locked Browser's snapshot is `{locked:true, tabs:[], data:null}`: no titles, URLs, bookmarks or history ever leave main.
- Storage: `browser.json` via `readAppJson/writeAppJson` (encrypted with the app's file encryption when that is on, plain otherwise): prefs, bookmarks, folders, history (only if "keep history" is on), last tab addresses. Never passwords, cookies or page content. Reads are normalized (`normalizeData`), writes debounced and flushed on shutdown and just before the app locks.
- Sessions/cookies themselves are in the Electron partition (not encrypted by the app; the UI says the lock is an access lock, not encryption).

## 3. Popups
`setWindowOpenHandler` always returns deny; main decides (`decidePopup`): allowed if blocking is off, the opener site is in "always allow", or the user pressed a mouse button/key in that page within 1.2 s; otherwise blocked, listed on the tab (URL shown for inspection) with Allow once / Always allow `<site>` / Dismiss. Allowed popups open as a tab in the same session (never a native window; `window.opener` links are therefore not kept, which can break popup-based sign-ins; the UI points to "Open externally"). Non-web targets are always blocked. Exceptions are listed in Settings with Remove and Reset.

## 4. Preferences
Homepage (validated; Use current page; Reset to default), startup (homepage / blank / restore previous tabs), popup blocking, history on/off (default off), stay signed in on/off (default on; off = temporary partition wiped on exit and when switched), protect Browser. Four separate clear actions: history, cookies and site data, bookmarks (two-click confirm), and (D5) saved passwords, which do not exist yet and are stated as such.

## 5. Lock (existing security, no second password)
- "Lock Browser" (shown only when an app lock exists) and "Protect the Browser tab" (starts locked each run). Locking destroys every tab's web contents (stops audio/playback, no overlay trick), keeps only the addresses in memory (never sent to the renderer) and shows the unlock form. Unlock = `verifyAuth(secret)` (`security.ts`; the same check as security-settings changes, no state change), with in-memory backoff after 3 failures; pages reload on unlock.
- App lock/idle/minimize/sleep: `initSecurity.beforeLock` flushes `browser.json` while the key is held, destroys every page and forgets all browser state; the next unlock reloads it (and starts locked again if protected).
- Locking never deletes cookies, bookmarks or history. Jobs: D4 has no jobs that use the Browser; D7's jobs must pause on Browser lock (recorded for D7).

## 6. Deferred from D4
Pop-out Browser window (needs a trusted toolbar window plus moving the views between windows; do with D6/D7 when the sidebar exists), history viewer list, per-site permission prompts (all refused for now), HTTP auth prompts (cancelled), context menus inside pages, find-in-page, zoom, tab drag/reorder, Browser pop-out in `PANELS`, "Browser audio muted while the tab is hidden", Browser lock idle timer separate from the app's.
