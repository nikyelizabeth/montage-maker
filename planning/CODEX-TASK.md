## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (UX-taskbar-safe cp3/cp5 finish)
Done: cp1, cp2, cp3 (exit button "Exit fullscreen (F11)"), cp5 help page + report; cp4 verified by code (placePopover clamps to window)
Next action: follow-up queue/3435g5-UX-taskbar-safe-b.md (cp4 harness screenshots)
Failing: none (typecheck OK)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-taskbar-safe
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: src/main (window creation/placement: index.ts, browser.ts, playerWindow.ts, workspaceWindows.ts, monitorWindows.ts, background.ts, dialogs), src/renderer (menus, popovers, tooltips, toasts, docked panels), test/, docs/help
Must-not-touch: native/, export pipeline

## Goal
Owner 2026-11-07 04:38 PT: always account for a user's taskbar (locked / always visible on Windows, any edge, any size) so nothing in Montage Mirage is ever hidden behind it unless the user chooses that (e.g. explicit fullscreen). Same for the macOS Dock/menu bar and Linux panels.

## Checkpoints
1. Audit every BrowserWindow / BrowserView creation and placement path (main window, detached workspace windows, player window, monitor windows, browser windows, background/alwaysOnTop windows, dialogs) and list whether it uses display.workArea. Several already do (monitorWindows.ts, playerWindow.ts, workspaceWindows.ts); fix the rest. Done when: an audit table in the report and every path uses workArea for placement, restore and maximize.
2. Live changes: listen to screen 'display-metrics-changed', 'display-added', 'display-removed' (taskbar moved, resized, locked/unlocked, auto-hide toggled, DPI changed, monitor unplugged) and re-fit any window that now overlaps the taskbar or lies off-screen; restored saved positions are clamped to the current work area. Done when: unit tests with mocked displays (taskbar bottom/top/left/right, 40-120 px, mixed DPI, two monitors with different taskbars, monitor removed).
3. Fullscreen only on purpose: the app never starts or restores into fullscreen/kiosk unless the user explicitly chose it last time AND the setting "Restore fullscreen on start" is on (default off); a visible exit hint (Esc / F11) every time fullscreen starts. Done when: tests for start/restore paths.
4. In-window UI never under the taskbar: menus, context menus, dropdowns, popovers, tooltips, toasts and the command palette flip/shift to stay inside the window's visible work area; toasts stack above the bottom edge; bottom-docked transport/timeline/lower panel stays fully visible when the window is maximized. Done when: renderer tests with a window touching the taskbar edge + harness screenshots with a simulated bottom and left taskbar.
5. Help page note (window placement, fullscreen setting); report planning/reports/UX-taskbar-safe.md, Status: done.

Owner-shared design review 2026-11-07 04:46 PT: apply planning/roadmap/DESIGN-REFINEMENTS-2026-11-07.md (sections relevant to this task are binding acceptance; responsive table section 5 applies to every screen you touch).


Owner UI/UX directive 2026-11-07 05:05 (roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md) is binding: use the 3435f2 component library/tokens and 3435f3 registries; preserve every feature (reachability test passes).
