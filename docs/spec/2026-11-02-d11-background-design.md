# D11 design: background work, hide/restore, completion actions

Status: design (2026-11-02). Product decisions: `2026-11-01-phase-d-decisions.md` "D11 Background work" (authoritative) and spec items 28-29. Builds on the job queue (`jobs.ts`), external extraction jobs (`extract.ts`), the window registry (`ipcGuard.ts`) and the D10 lock engine (`security.ts`).

## 0. What exists today (audited)
- Closing the editor window quits the app (`window-all-closed` -> `shutDown()` -> `abortAllJobs()`): jobs are saved and resume later, nothing keeps running.
- App lock: `pump()` starts nothing while `isLocked()`; a running unprotected job keeps going; protected jobs pause (`lockAllAreas`, `lockProjects`); jobs.json is not saved while locked. Extraction jobs follow the Browser lock (`onBrowserLock`).
- No tray, no notification, no completion action, no keep-awake. The export completion choice (keep / close / ask) does not exist.

## 1. Settings (additive: `AppSettings.background`, absent = defaults)
`BackgroundSettings` (pure, `src/shared/background.ts`, normalised like other settings; unknown values fall back to the defaults):
- `closeBehavior`: `ask` (default) | `background` | `quit`. Only matters while a job is running or queued; with none the window closes and the app ends as before.
- `hiddenTypes`: per job type (`render`, `convert`, `split`, `extract`) whether it may keep running while the app is hidden. Default all true. A denied type makes "Hide app" refuse with the reason (the app is minimised instead); nothing is paused silently.
- `restoreWhenDone`: default true. When hidden and no job is running or waiting any more the window comes back (so a hidden app never lingers without work).
- `keepAwake`: default true. `powerSaveBlocker('prevent-app-suspension')` only while a job runs; the screen may still turn off. Released when the jobs end or the app exits.
- `queueWhileLocked`: `finish-current` (default, today's behaviour) | `continue`. `continue` lets queued jobs that need no keys start while the app is locked, but only when app encryption is off (with encryption on, jobs.json cannot be saved while locked, so the queue waits; the setting says so).
- `done[type]` for each job type: `notify` (default true; only when the window is not in front), `sound` (false), `openFolder` (false), `openLibrary` (false), `then` (`nothing` default | `quit` | `sleep`).

## 2. Hide / restore (main, `background.ts`)
- A system tray icon is created the first time the app is hidden (an icon drawn in code; no asset to ship). If the tray cannot be created, Hide falls back to minimise and says so; the window is never hidden without a restore path.
- Hide is allowed only while something is running or queued and every active type is allowed (section 1). It hides the editor and all pop-out/monitor windows (`hide()`, not close; the Browser views are children of their window). Hiding alone does not lock. "Hide and lock" is a separate button that goes through the lock rules in section 4.
- Restore: tray click, tray menu "Show Montage Maker" / "Show progress" (also switches to Jobs), starting the app again (single-instance `second-instance`), and automatically when work ends (`restoreWhenDone`) or a countdown is cancelled. The tray menu also has Lock and Quit. There is never an invisible process without a tray entry: the tray is created before hiding, destroyed when the window is shown again.
- Locked state: a locked window already shows only the lock screen (renderer), so restoring needs the PIN or password. While locked or in a decoy session the tray tooltip is neutral ("Montage Maker"), unlocked it shows counts only ("2 jobs running"); never names, paths or previews.
- Closing the window with jobs active: `closeBehavior` `ask` shows a native dialog ("Keep working in the background / Quit and stop jobs / Cancel"); `background` hides, `quit` quits as before. Any quit path (`shutDown`, session end, `before-quit`) sets `quitting` first so the close handler never blocks it. OS shutdown uses the existing session-end clean-up and the normal job recovery.
- Tray "Quit" with jobs active asks first (jobs are saved and resume at the next start).

## 3. Completion actions
- Detected from the job summaries pushed to the renderer (`jobs:changed` source): a job that moves from running/queued/paused to `done` or `failed`, for every type including extraction. The first snapshot (jobs loaded from disk) never triggers anything.
- Per finished job (`done` only): notification, sound (`shell.beep()`), open the output folder, open in Library. Rules:
  - Locked, decoy, or Jobs section locked: only a neutral notification ("A job finished", no title, no sound unless chosen) - never a folder, path or title. Folder/Library actions are skipped, not deferred (nothing opens by itself after unlock).
  - Outputs in a protected destination (`library.domain`) or a protected project: neutral text, no open-folder.
  - Open folder uses the existing `showItem` on the first plain output; Open in Library switches the editor to the Library (only when unlocked and the Library section is open).
  - A failed job gets a notification ("A job failed") when notifications are on, nothing else.
- "When everything finishes" (`then`): `quit` or `sleep`. It fires only when the queue is idle (no running, queued or paused jobs), every job in the busy stretch ended `done` (a failed, cancelled or paused one cancels it with a notification), and the last job with an action asked for it. It can also be armed once from Jobs ("After all jobs finish: nothing / quit / sleep"; in memory, cleared when used or when the app starts). Always behind a visible countdown (default 60 s, 10-600) in a small always-on-top window with Cancel; the countdown is owned by main, the window is only a display (no preload, no IPC, navigation to `mm-cancel:` is intercepted). New work starting during the countdown cancels it. Sleep is `SetSuspendState` (hibernates instead if Windows has hibernation on and sleep off); the existing suspend hook locks the app. Quit goes through `shutDown`. Nothing else is ever closed or deleted by a completion action.
- Export completion choice (decision D11): `keep` (default) | `close` | `ask`, in the export dialog (before and while running) and on the job row. Renderer-owned (the editor owns the project): a job id maps to the project it was started from (file path, or protected domain). On success only, and only if that project is still the open one, `close` saves it (current work, not the exported snapshot) and returns to Home; if saving fails or the project has no file it stays open and says so. `ask` shows a Close / Keep dialog. Completion while locked waits for the unlock and then asks neutrally. Failed or cancelled exports do nothing. Closing a project is not quitting.

## 4. Locking and protected jobs
- Auto-lock, sleep, lock-on-minimise: unchanged. Protected jobs pause (resume after unlock), unprotected ones continue.
- Manual lock with protected jobs running (lock button, tray Lock, Hide and lock): ask "Pause them and lock / Cancel lock" (native dialog from main, before `lock()`).
- Not built (deferred, stated up front): the decision's third choice and the setting "Keep protected jobs running while locked" (scoped background authorization). It needs job-scoped key leases in the keyring, the job runner and staging independent of `isLocked()`, and a re-derivation of what jobs.json may hold while locked; that is its own design with a senior review. Until then protected jobs always pause on lock and the settings text says so.

## 5. Security and lifecycle review points
- New surface: a tray, a countdown window (role `worker`, created by `createAppWindow`, no preload, sandbox), a native quit/sleep path, one `powerSaveBlocker`. No new IPC to anything but the editor (`bg:*` channels default to editor-only delivery and are refused in decoy by the default-deny list).
- Hidden windows stay in the registry; locking still destroys views and the lock screen covers the editor. The tray never shows names.
- Quit/sleep are only reachable from armed state with a countdown, re-checked when it ends.
