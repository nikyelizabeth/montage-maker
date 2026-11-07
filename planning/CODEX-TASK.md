## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (UX-taskbar-safe-b)
Done: cp1, cp2 (no gap, no test needed), cp3
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-taskbar-safe-b
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: src/renderer (menus, popovers, toasts, docked panels), test/, docs/help, planning/app/checks
Must-not-touch: native/, export pipeline

# Follow-up to UX-taskbar-safe (cp1-3, cp5 done; cp4 evidence left)

## Manager decisions (already made)
- Esc is NOT used to leave fullscreen (spec ux-plan: Esc belongs to Focus preview and dialogs). The exit hint is the header button "Exit fullscreen (F11)"; Preferences text corrected.
- In-window popovers/context menus/tooltips already clamp to the window via shared/popover.ts placePopover (tested in test/popover.test.ts); the window is placed inside the workArea, so no new placement code is needed unless a check finds a gap.

## Checkpoints
1. Harness check (one, via planning/hw.ps1 check) with the window maximized and a simulated bottom and left taskbar: toasts (.ui-toasts / .toast), a context menu opened near the bottom-right and the bottom-docked transport/timeline are fully visible. Done when: screenshots saved under planning/app/shots and any overflow found is fixed.
2. If a gap is found, add a renderer/shared test for it. Done when: test passes (quote output).
3. Write planning/reports/UX-taskbar-safe.md final audit (table of window paths from cp1) and set Status: done.
