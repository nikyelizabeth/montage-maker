# Test window mode (`MM_TEST_WINDOW_MODE`)

UI harness runs must not steal the owner's keyboard or screen focus. Unpackaged test launches honour `MM_TEST_WINDOW_MODE` only when `MM_TEST_HOOKS=1` and `MONTAGE_USER_DATA` are set (`src/shared/testHooks.ts`). Packaged builds and normal `start-dev` runs ignore it entirely.

> **Since 2026-11-12 the default is `desktop`** (background + moved to another virtual desktop, per lane) and agents never set `foreground` by hand: see `docs/TESTING-WINDOWS.md`, which wins where this page differs.

## Modes

| Value | Behaviour |
|---|---|
| `background` (default for `planning/app/start.ps1 -Hooks`, `npm run qa:ui`, agent harness) | Windows stay visible via `showInactive()`; never `show()`/`focus()`/`moveTop()`/`setAlwaysOnTop()`/`flashFrame`. `webPreferences.backgroundThrottling=false`. Placed on a secondary monitor when present, else bottom-right of the primary work area (content size preserved for screenshots). Windows are not focusable (`setFocusable(false)`). |
| `foreground` | Previous behaviour: normal `show()` / `focus()` (for debugging a focus-sensitive failure). |
| `hidden` | No visible window; screenshots still use CDP `Page.captureScreenshot` / `fromSurface`. |

## How the owner switches modes

```powershell
# Default (background) — no env needed for qa:ui / start.ps1 -Hooks
npm run qa:ui

# Old steal-focus behaviour
$env:MM_TEST_WINDOW_MODE = 'foreground'
npm run qa:ui

# Invisible windows
$env:MM_TEST_WINDOW_MODE = 'hidden'
npm run qa:ui
```

Or for a single harness start:

```powershell
$env:MM_TEST_WINDOW_MODE = 'foreground'
powershell -NoProfile -File planning/app/start.ps1 -Hooks
```

## Input: CDP / DOM only

All in-app checks must drive the UI with:

- CDP `Input.dispatchKeyEvent` / `Input.dispatchMouseEvent`
- Synthetic DOM `KeyboardEvent` / `MouseEvent` / `PointerEvent` / `.click()`

OS-level SendKeys, robotjs, nut.js, pyautogui, AutoHotkey, `keybd_event` / `SendInput`, etc. are forbidden. `scripts/qa-ui/run.mjs` scans `planning/app/checks` and fails the run if any banned pattern appears. Native file dialogs in tests are answered by test hooks (`MM_TEST_OPEN_PATH`, pick-* hooks) — never a real modal.

## Focus-dependent checks

Where a check needs `document.hasFocus()` / window focus, use CDP:

```js
await send('Emulation.setFocusEmulationEnabled', { enabled: true })
```

Do **not** call `Page.bringToFront` in background mode (it can activate the OS window). `planning/app/cdp.mjs`, `shot-target.mjs` and `eval-target.mjs` already skip `bringToFront` unless `MM_TEST_WINDOW_MODE=foreground`.

## Focus-steal log

Set `MM_TEST_FOCUS_LOG` to a file path (qa:ui sets one automatically). The main process appends one line per suppressed or actual focus-steal API call (`suppress:show`, `steal:focus`, …). The qa:ui report meta line summarises the counts.

Full pr-matrix parity (background vs foreground, same blocking pass/fail; background steal 0): `planning/reports/PROC-ui-tests-background-full-matrix.md`.
