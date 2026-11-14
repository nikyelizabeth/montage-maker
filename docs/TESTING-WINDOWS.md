# Test windows: background and virtual desktops

Owner rule (2026-11-12): test windows must not take over the owner's screen. Everything here applies only to an unpackaged app started with `MM_TEST_HOOKS=1` and an isolated `MONTAGE_USER_DATA` (`src/shared/testHooks.ts`); packaged builds and normal dev starts ignore it. Older detail (CDP-only input, focus emulation): `docs/testing/test-window-mode.md`.

## Rule for agents and scripts

**Never set `MM_TEST_WINDOW_MODE=foreground` by hand. Only the real-OS-input checks listed below use it.** Leave the variable unset (= `desktop`).

## Modes (`MM_TEST_WINDOW_MODE`)

| Value | Behaviour |
|---|---|
| unset, `desktop` (alias `desktop2`) — **default** | Same as `background`, and every test window is moved to another Windows virtual desktop right when it is first shown (revealed at opacity 0, moved, then made opaque, so it does not flash on the owner's desktop). With fewer than 2 desktops, or if the move fails, the window stays in `background` mode and the app logs once: `create a second desktop with Win+Ctrl+D`. |
| `background` | Never activates: `show()` becomes `showInactive()`, `focus()`/`moveTop()`/`flashFrame()`/`setAlwaysOnTop(true)` are suppressed, windows are not focusable. `maximize()` is replaced by "fill the display's work area + `showInactive()`" (`suppress:maximize`), because a real maximize shows **and activates** the window. Quiet modes never start fullscreen. Placed on a secondary monitor when present, else bottom-right of the primary work area. |
| `hidden` | No visible window; CDP screenshots still work. |
| `foreground` | Old behaviour (normal `show()`/`focus()`). Only for the checks below. |

## Which virtual desktop

Desktops are read from `HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\VirtualDesktops\VirtualDesktopIDs` (in order: Desktop 1, 2, 3, …). The app never creates desktops.

| Who launched the app | Desktop |
|---|---|
| Lane A (`montage-maker-dev`) | 2 |
| Lane B (`montage-maker-laneb`) | 3 |
| Anything else (release-auto, QA in the main checkout, lane C) | 4 |

- Lane comes from `MM_LANE=A|B` if set, else from the app folder name.
- `MM_TEST_DESKTOP=<n>` (1-based) overrides the mapping.
- The owner's current desktop (the foreground window's desktop, else `CurrentVirtualDesktop`) is never used: if the chosen desktop is current or missing, the next existing one of Desktops 2–4 is used, else `background`.
- The move uses the documented `IVirtualDesktopManager::MoveWindowToDesktop`. Windows only allows it for windows of the calling process, so it runs inside the Electron main process (`src/main/testDesktop.ts`, via the MIT `koffi` FFI devDependency, loaded only under test hooks).

## Screenshots on another desktop

Windows "cloaks" windows on other desktops. Test runs already start Chromium with `--disable-features=CalculateNativeWinOcclusion`, `--disable-renderer-backgrounding` and `--disable-backgrounding-occluded-windows` (`src/main/index.ts`), and test windows have `backgroundThrottling: false`, so a cloaked window keeps painting and CDP `Page.captureScreenshot` (`fromSurface: true`) returns real frames. No offscreen-rendering fallback was needed (proof: `planning/app/checks/test-window-desktop.mjs`, 181 KB 1366x768 shot of the Home screen with the window on Desktop 2; qa:ui `--only=1366x768@100` PASS 202/0 with 3 windows moved).

`Page.bringToFront` can activate the OS window (and would switch the owner to the test desktop), so every check sends it only when `MM_TEST_WINDOW_MODE=foreground` (`planning/app/cdp.mjs`, `shot-target.mjs`, `eval-target.mjs`, `checks/lib/fresh.mjs`, `checks/lib/profiles.mjs` and the individual checks).

## Checks that need foreground (real OS input)

| Check | Why |
|---|---|
| `planning/app/checks/browser-real-clicks.mjs` (also started by `qa-ui-harness.mjs` for its "browser real OS clicks" row) | Sends real OS mouse clicks to the Browser chrome (the bug it guards only reproduces with real input); the window must be on the visible screen and focused. |

Every other check, the harness and `npm run qa:ui` run in the default `desktop` mode.

## Focus log

With `MM_TEST_FOCUS_LOG=<file>` (qa:ui sets one) the main process logs one line per event: `suppress:*` (prevented activation), `steal:*` (foreground mode only), `reveal:showInactive`, `desktop:moved:<n>`, `desktop:fallback-background`, `desktop:move-failed:<hresult>`. The qa:ui report shows `steal` and `moved to desktop` counts; `steal` must be 0 outside foreground checks.

## Check timing / flake log (local only)

`npm run qa:ui` and `hw.ps1 check …` runs append one JSON line per check to `planning/logs/check-stats.jsonl` (`{ check, ms, result, retried }`). qa:ui records each stage row; checks that import `planning/app/checks/lib/fresh.mjs` or `profiles.mjs` also record process wall time on exit (covers most `hw.ps1 check` scripts). Set `MM_CHECK_STATS=0` to disable. The file is local (under gitignored `planning/`); the weekly `npm run maint:check` report summarises the 10 slowest and quarantine candidates — it never auto-skips or deletes checks.
