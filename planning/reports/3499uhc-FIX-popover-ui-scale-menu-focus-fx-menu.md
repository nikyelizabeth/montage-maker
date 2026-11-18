# 3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu
Agent: claude-opus
Result: done

Journey status: Music Studio J1 mixing: the built-in effect editors' menus now work at 125 % / 150 % interface scale and by keyboard; effect commands reachable from Edit › Mixer; own presets can be renamed, exported and deleted. No passing journey stage regressed (full npm test 0 fail).

## What / why
1. **Popovers under the UI scale** (cp1). The UI scale is a CSS `zoom` on `<html>`; Chromium gives rects, clientX/Y and `innerWidth/Height` in window px while fixed `left/top/max-height` are CSS px that get zoomed again. One conversion, in one place:
   - `src/shared/popover.ts`: pure `zoomOf(styleZoom)` and `toCssBox(box, z)`; `placePopover` stays pure.
   - `src/renderer/src/components/usePopoverPlace.ts`: anchor, popover size and window are divided by the root zoom before `placePopover`, so the written style is CSS px. Scroll-area clip boxes now scale `clientWidth/clientLeft` by the rect/layout ratio (units match the rect whatever zoom applies). Exports `rootZoom()` and `cssPoint(x, y)`.
   - `src/renderer/src/ui/Controls.tsx` `ContextMenu`: `at` is documented as window px and converted with `cssPoint` for its zero-size anchor (covers InsertEditor, PluginSlotsDialog, Gallery — all pass clientX/Y).
   - `InsertEditor.tsx`: the interim local `rootZoom()` correction is removed (one implementation, not two).
2. **Keyboard-opened menus take the focus** (cp2). `MenuList` gets `ready` (false while the popover is still `visibility: hidden` on first placement); `Menu` and `ContextMenu` pass `style.visibility !== 'hidden'`, so the start item is focused once placed. `ContextMenu` now returns focus to the element it was opened from on close (the knob), like `Menu` already did for its button; a chosen item that moves focus itself runs after and wins.
3. **Edit › Mixer** (cp3): `menuModel.ts` submenu with Effects and sends…, Open effect editor, Bypass effect, Save effect preset…, Compare A/B (same `music` scope: hidden in Video, shown in Music / Music Video). Snapshot menu paths updated (no keys), `npm run ui:inventory` regenerated.
4. **My presets: rename / export / delete** (cp4) in the Presets menu, offered only when the profile has its own presets of this effect type, through the existing `window.api.audio.insertPresets` `rename` / `remove` / `exportFile` (no new IPC). Each opens a small inline form (shared `Select` / `TextField` / `Button`): pick the preset, then Rename / Export… / Delete; delete shows a confirmation sentence and a danger button, Cancel deletes nothing.
5. Self-review + docs (cp5): `docs/help/music/effects.md` presets section documents the three entries, Edit › Mixer named under "Open an editor", Shift+F10 focus/Escape described; the two Limits lines (Edit menu, 125/150 % + focus) removed.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/popover.test.ts test/insertEditor.test.tsx test/stripSlots.test.tsx`: tests 29, pass 29, fail 0 (before cp4 tests were added).
- `test/insertEditor.test.tsx` after cp2+cp4: tests 12, pass 12, fail 0 (new: "keyboard-opened menus: the start item takes focus once the popover is visible; Escape closes only the menu", "my presets: rename, export and delete (with confirmation) through the bridge; none offered without own presets").
- `test/menuItems.test.ts test/commands.test.ts test/shortcutSnapshot.test.ts`: tests 26, pass 26 (first run failed only on the expected snapshot menu path `Edit > Mixer`, fixture updated); new "Edit > Mixer holds the effect commands; hidden in Video, shown in Music and Music Video" pass.
- `npm run typecheck`: clean. `npm run build`: ok.
- Full `npm test`: **tests 4697, pass 4691, fail 0, cancelled 0, skipped 6**.
- `npm run docs:map:check` was stale -> `npm run docs:map` regenerated (2045 files).

## In-app harness (planning/app/checks/fx-editors-cp3.mjs, via planning/hw.ps1 check)
Harness extended: 125 % runs, `near` (menu top-left within 40 window px of its control box, or above it when flipped), Escape sent to the focused element (the menu item, not the menu box), `focusBack`, `dialogStillOpen`, Edit › Mixer probe + shot.

| check | 1440x900 | 1366x768 |
|---|---|---|
| compMenu150 inside / near / focus | true / true / menuitem (menu 444,699; control 409,680) — was 656,1039 outside | true / true / menuitem |
| compPresets150 inside / near / focus | true / true / menuitem | true / true / menuitem |
| compMenu125, compPresets125 | inside, near, menuitem | inside, near, menuitem |
| 100 % eqMenu / eqPresets / compMenu | inside, near, menuitem | inside, near, menuitem |
| Escape: closed / focusBack / dialogStillOpen | true / true / true (all menus) | true / true / true |
| editMixer items | Effects and sends…, Open effect editor, Bypass effect, Save effect preset…, Compare A/B | same |

Shots (Read and checked): `planning/app/shots/fx-editors-cp3-comp-menu-mirage-150-1440x900.png` (menu right under Threshold, focus ring on "Show automation lane"), `fx-editors-cp3-comp-presets-mirage-150-1366x768.png` (Presets menu hanging from its button, inside the window, first preset focused), `fx-editors-cp3-edit-mixer-mirage-1366x768.png` (Edit › Mixer flyout with the five rows).

## Self-review (no separate UIREVIEW, Size medium fix of a reviewed screen; owner rule 2026-11-13 03:33)
| element | expected | app | status |
|---|---|---|---|
| parameter menu at 150 % | next to its control, inside window | 19 px under the control box, inside | fixed |
| Presets menu at 150 % | under the button, inside | under the button, inside | fixed |
| keyboard menu focus | first item focused | focus ring on first item | fixed |
| Escape in a menu | closes only the menu | menu closed, knob focused, dialog open | fixed |
| Edit › Mixer | 5 effect commands | 5 rows, flyout right of Edit | done |
| Rename/Export/Delete | own presets only, delete confirms | covered by render test (stub bridge); not shot in-app (a fresh profile has no own presets) | done (unit-tested) |
| Edit-menu hover tooltip covers flyout rows | — | existing menu-row description tooltip overlaps the flyout while hovering (pre-existing behaviour of components/Popup) | not in scope, noted |

## Codex decisions
- Rename/Export/Delete act on a preset chosen in a small inline form (Select of the profile's presets of this type) instead of per-preset submenus: `MenuEntry` has no submenus and the Save form already uses this inline pattern.
- `near` is measured to the parameter control box (knob + readout), which is the menu anchor by design, not to the knob dial.
- Commits: cp1-cp4 touch the same files (Controls.tsx, InsertEditor.tsx, insertEditor test) and could not be split without interactive staging, so they land as one validated code commit; docs/report in the same commit.

## Follow-ups
- `planning/queue/3499uhcb-FIX-legacy-popup-ui-scale.md`: the older `components/Popup.tsx` (menu-bar menus, legacy `components/ContextMenu.tsx`, TitlePrompt) places from window-px rects the same way; likely the same 125/150 % offset there. Outside this task's Owns; verify + fix with the shared `toCssBox`/`zoomOf`.

## Not mine / Manager: delete
- Untracked `test/j2kProbe.scratch.test.ts` and the dirty planning files present on entry: not mine, left alone.
- Manager: delete `planning/tmp-snap.txt` (stray scratch file I created by mistake; untracked, no content of value).

## Re-promotion 2026-11-18 (claude-opus)
Queue file 3499uhc re-promoted this already-finished task (original work f8fc458fd, ancestor of HEAD; follow-up 3499uhcb also done). No code change. Spot check: `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx test/commands.test.ts test/shortcutSnapshot.test.ts test/menuItems.test.ts` → tests 49, pass 49, fail 0 (incl. "keyboard-opened menus: the start item takes focus…", "Edit > Mixer holds the effect commands…", "my presets: rename, export and delete…"); `npm run typecheck` clean. Agent: claude-opus. Result: done.
