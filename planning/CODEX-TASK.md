## STATE (updated 2026-11-18 by claude-opus)
Last commit: 85c707558 3499uhcb-FIX-legacy-popup-ui-scale cp1-cp3 (Claude)
Done: cp1, cp2, cp3 (all in 85c707558, ancestor of HEAD); re-promoted duplicate closed
Next action: none, task done
Failing: none
Files in progress (uncommitted): none (pre-existing dirty planning/app/shots/fx-editors-cp3-* not mine, not committed)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: 3499uhcb-FIX-legacy-popup-ui-scale
Release: 1.6.11
Lane: A
Size: small
Depends: 3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu
Owns: src/renderer/src/components/Popup.tsx (placement only), src/renderer/src/components/ContextMenu.tsx (usePlaced / anchor conversion only), test/popover.test.ts, test/ (new render test if cheap), planning/app/checks/legacy-popup-zoom.mjs, planning/reports/3499uhcb-FIX-legacy-popup-ui-scale.md
Must-not-touch: native/, src/main/, src/shared/menuModel.ts, styles.css tokens, any qa:ui baseline, src/renderer/src/components/usePopoverPlace.ts and src/shared/popover.ts (use their exports, do not change them)
Tests: typecheck; test/popover.test.ts + the menu/popup tests under test/ (Grep Popup / MenuPanel / TitlePrompt); harness at 1366x768 and 1440x900; full npm test + build before the last commit (shared UI change)
Patent: none known

## Goal
3499uhc made the shared `ui/` popovers (usePopoverPlace, ui ContextMenu) correct under the root-zoom UI scale with `zoomOf` / `toCssBox` (src/shared/popover.ts) and `rootZoom` / `cssPoint` (components/usePopoverPlace.ts). The older `components/Popup.tsx` MenuPanel (menu-bar menus, flyouts, legacy `components/ContextMenu.tsx`) and `TitlePrompt` (`usePlaced`) still pass window-px rects / clientX and `innerWidth/Height` to `placePopover` / `placeFlyout` and write the result as fixed CSS px, so at 125 % / 150 % they very likely land at zoom x their place.

## Checkpoints
1. **Measure first.** planning/app/checks/legacy-popup-zoom.mjs (`// check: oneoff ...` tag line): at `document.documentElement.style.zoom = '1.5'` and `'1.25'`, open File and Edit from the menu row, open Edit â€º Mixer (Music Studio, MM_FLAG_MUSIC_STUDIO=1) and one legacy right-click menu (timeline clip). Report each panel's rect vs its anchor (`inside`, `near` = within 40 window px). Done when: the numbers are in the report (if everything is already inside and near, stop: Result done, no code change).
2. **Fix centrally** (only if cp1 shows the offset): in MenuPanel's `place()` convert the anchor box, panel size and viewport with `toCssBox` / divide by `rootZoom()` before `placePopover` / `placeFlyout` (one place); legacy ContextMenu / TitlePrompt points via `cssPoint`. Done when: a pure test of the conversion for a flyout passes and the harness reports inside + near at 125 % and 150 % for all probes at both sizes, and 100 % unchanged.
3. Self-review: Read the 150 % shots of the Edit â€º Mixer flyout and a right-click menu; report table; Manager decisions below honoured.

## Manager decisions (already made by claude-opus, 2026-11-13, 3499uhc)
- One conversion only: reuse `zoomOf` / `toCssBox` / `rootZoom` / `cssPoint`; never a per-component correction.
- Callers keep passing window px (clientX/Y, rects); the placement layer converts.
- `placePopover` / `placeFlyout` stay pure and unit-agnostic.

## Commit rule
One commit per checkpoint that passes its done-when, subject ending `(Claude)`; report + CODEX-LOG line in the last commit. New planning files with `git add -f`.
