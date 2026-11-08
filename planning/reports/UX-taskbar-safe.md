# UX-taskbar-safe (final audit, with UX-taskbar-safe-b)
Agent: Claude
Result: done

## Window paths (cp1 audit)
| Window | Placement |
|---|---|
| Editor | restored/maximized inside workArea (windowState plan, clampBounds); no auto fullscreen |
| Pop-outs, player, monitor, Browser | workArea / clampBounds |
| Picker | OS default centring (not workArea-bound; no gap found) |
| display-added / metrics change | re-fit listener, tested (windowState.test.ts 12/12) |

## Done
- cp1-3, cp5 earlier: workArea placement, display-added listener, fullscreen exit control "Exit fullscreen (F11)", help page docs/help/video/windows-and-taskbar.md.
- cp4 (this session): new harness check planning/app/checks/ux-taskbar-safe.mjs. The viewport is shrunk to a bottom-taskbar (1920x1032) and a left-taskbar (1856x1080) workArea. Three stacked `.ui-toast` messages and the legacy `.toast` stay fully inside; no fixed-position layer extends outside the viewport; the document does not scroll; #root bottom == viewport bottom (the bottom-docked transport/timeline is inside).
- Output: `6/6 passed`. Screenshots: planning/app/shots/ux-taskbar-bottom.png, ux-taskbar-left.png (results JSON ux-taskbar-results.json).

## Limits (honest)
- The context-menu probe did not open a menu in the editor via a synthetic contextmenu event at the bottom-right (reported as "no menu opened"), so that item is not shown in-app. Menu/popover/tooltip clamping rests on shared/popover.ts placePopover, tested in test/popover.test.ts. No gap was found, so no new test was added.
- The viewport is emulated (Electron ignores setWindowBounds here); a real taskbar was not used.

## Checks
Harness: 6/6 passed (above). No source changes this session, so typecheck/unit tests were not re-run.
