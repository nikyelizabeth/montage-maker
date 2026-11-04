# UI plan: changes during build

Companion to `2026-11-03-ui-plan.md` (kept separate so the reviewed plan stays as approved).

## H8 (task 15)
- **Montage toolbar only.** Library/Convert/Split/Jobs/Browser keep their own page buttons (lifting would duplicate controls); nothing was moved. Plan items without a handler are omitted: Storyboard toggle, Transitions (no section of its own), Timeline focus, AI Enhance; Audio = the Mixer (`view.mixer`). Tools are App-level commands only (component-local timeline/preview keys have no stable binding for a header button). Added `section.text`/`section.effects` (open the Properties section in the current mode; they do not scroll to it).
- **Defaults:** Quick = Save, Import, Text, Effects, Audio; Advanced adds Folder and Focus. Save is the one essential. Prefs can only hide (`hidden`), as in the plan.
- **Width rule:** tool widths are estimated (`toolButtonWidth`), not measured. When labelled tools do not fit beside the tabs, the labels go (icon only, tooltip + `aria-label`) before a third row is used; measured: 7 tools at 1440 px = 2 rows, 57 px.
- **Preferences:** the Toolbar list sits in the existing dialog (a "Window and workspace" tabbed page does not exist yet); W1/W2 add to it.

## H7 (task 14)
- **Scope is what has an App-level handler.** AI/Tools/Window/most Security/Help rows were bound in H2b. H7 adds the Media menu (Import files/folder = `importPaths` with the pickers, plus Open Library), `security.signOut` and `help.shortcuts`. New `Media` command category. Everything else the plan lists for these menus lives inside components (needs selected ids or panel-local state) or has no destination: omitted and listed in the command map; AI Enhance/Upscaling stay unbuilt.
- **Keyboard shortcuts list** = `shortcutGroups(platform)` over the static `COMMANDS` (no dynamic data), shown by `ShortcutsDialog`.

## H6 (task 13)
- **Local commands are now menu rows.** H2a kept `timeline.*`/`preview.*` as help-only ids; H6 has `TimelineView` and `PreviewPlayer` register handlers while mounted (`registerCommands`), so the row appears only while the panel is on screen (no dead rows). The H2a test "menus contain only non-local commands" became "local commands in menus apply only in Montage"; "a menu id appears once" became "once within one menu" (Split/Duplicate/Remove are in both Edit/Trim and Clip).
- **Shared edit path.** `TimelineView.editKey(k, ctrl)` is the former key chain (text, music, clip split/remove/duplicate/select all); the key handler and the menu both call it.
- **Selection state.** New need `selection:clip` (`CommandContext.clipSelected`); App subscribes to `getSelection().keys.size > 0` only, so it re-renders when the selection becomes empty/non-empty, not on every click.
- **Omitted (listed in the command map):** trim start/end to playhead, In/Out, ripple (no handler), add scene/panel, snapping, rows, clip properties/replace/duration/speed/transitions/effects/audio (no App-level handler), loop and preview quality, Fullscreen checked (flag held by `Header`). Mode rows are added (`view.modeQuick`, `view.modeAdvanced`); the Storyboard and region show/hide rows wait for their features.
- **CSS:** `.menu-label` gets `flex: 1 1 auto` so rows with a check column keep the label next to it.

## H5 (task 12)
- **`CHROME_H` 49 -> 28.** Row 1 is the title bar and the caption buttons sit in it; row 2 is below them. Measured: header 57 px at 1440 wide (row 1 28, row 2 28, 1 px border), the plan's budget was 56. Before (H1 measure): the old single bar was 49 px, so the two rows cost 8 px more but carry the menus.
- **Tab row is 28 px, not 26** (buttons need it); total 57.
- **No profile chip in row 1** and no contextual toolbar yet: the chip would need a profile-name source that is safe for decoy/hidden profiles (S1), the toolbar is H8. `headerLayout` already takes the tool widths (row 3 / More rules tested); `.header-tools` is an empty slot.
- **Menus**: the bar renders the whole `MENU_MODEL` (File Edit View AI Tools Security Window Help). Trim/Timeline/Clip/Playback/Media menus and the workspace-dependent hiding arrive with H6/H7. Below the width where menus + name + Lock do not fit, the bar becomes one compact "Menu" button (submenus); Alt/F10 access is then not available (windows are >= 1100 px wide, so this is for small zoom-ins only).
- **Right cluster overflow** (estimate, Assistant, Quick/Advanced, in that order) goes into the "More" menu; Undo/Redo and Export never move. `data-testid="assistant-btn"` is absent while Assistant is in More.
- **`TopBar.tsx` is an empty stub** (`export {}`): the unattended run could not run `git rm`/`git mv`. Delete the file by hand.
- The estimate chip is always drawn in full (`short` is gone); the old shortened form is not needed now that it can move into More.

## P1 (task 1)
- **Centre away, caps binding (15 item 4).** The item says surplus width goes "to the bottom row". Width cannot move to a row that already spans the whole width, so in `layoutTracks` the width the 40 % caps cannot take stays with the (empty) centre placeholder, which is then a `strip`. The bottom grows only when row 1 is entirely away (thin strip row). Revisit when P2 adds the Preview pop-out and the centre-away case can be seen.
- **Short top row.** When row 1 is under 120 px a side rail becomes a horizontal strip of 160 px in its column (`STRIP_WIDTH`) rather than a 24 px vertical rail.
- **Hidden regions** use the same 24 px `RAIL` (was 30).
## P2 (task 2)
- **Preview pop-out and Preview rail not built.** The monitor windows (D3.5) draw one panel's content only; "Crop of final composition" (the whole composition) is not built, so there is no preview replica a Preview window could show, and a second preview renderer is forbidden by the plan. `preview` stays out of `VIEW_READY`, the Preview has no pop-out button, and the centre-away layout case stays unused. Revisit when the full-composition draw exists.
- `DetachedRail` (`components/DetachedRail.tsx`) is used for regions (vertical 24 px rail, or horizontal strip for the bottom and for the short-row `strip` mode) and for detached sections (`row`: a 24 px header-only row replacing the section; the section's own body is not mounted). Focus = new `workspace.focus(key)` (`workspace:focus`, `focusWindow` in `workspaceWindows.ts`: exact-key check, refused while locked, restores a minimised window; editor-only channel by default, test in `windows.test.ts`).
- Scroll memory: `renderer/src/scrollMemory.ts` (`createScrollMemory`), applied to the Library, Preview and Properties region bodies in `AdvancedView`; the Timeline and the sections keep their own state as before.
- The `Detached` block in `PopOut.tsx` is no longer used by `AdvancedView`; it is still used by the other views (kept).
## P3 (task 3)
- Whole-page views (Jobs, Browser) use `DetachedRail` with `banner` (one 24 px line at the top). The Library view has no detach path in `App.tsx`, so it has no banner. The old `Detached` block in `PopOut.tsx` is now unused.
## H1 (task 4)
No visible change. Added `shared/theme.ts` (`THEME`, `THEME_CSS_VAR`, `WINDOW_BACKGROUND`; `test/theme.test.ts` compares every constant with the `:root` custom properties in `styles.css` and fails if the main files keep a `#0f1115` literal) and `shared/accelerator.ts` (`parseAccelerator`, `matchesEvent`, `formatAccelerator`, `toElectronAccelerator`, `acceleratorId`, `canonicalKey`; `test/accelerator.test.ts`). Window backgrounds in `index.ts`, `monitorWindows.ts`, `workspaceWindows.ts` and the picker page CSS now use the constants. Other literals (`#1a1d24` thumbnail flatten, `#14171d` background-task page in `background.ts`) are image/HTML content, not chrome, and stay.
- **Header measurement (current `TopBar`, `.topbar`).** Height 49.19 px (padding 8/12, single row, `white-space: nowrap`) at both window widths measured: inner width 1904 (window 1920) and 1264 (window 1280), 100 % zoom, zero wrapping; at 1264 px Tutorial/View/Settings/Lock collapse into the `...` menu (labels "Est. -", Mixer and Assistant stay). Script `planning/app/checks/t42-4-header.mjs`, screenshots `planning/app/shots/t42-4-header-1920.png` and `-1280.png`.
- **Shortcut inventory (before H2c).** Window-level listeners: `App.tsx` Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z (undo/redo, skipped in text fields); Ctrl+L (lock, only unlocked); F1 (Tutorial) and Ctrl+N / Ctrl+O / Ctrl+S / Ctrl+Shift+S (new/open/save/save as, only unlocked). `TopBar.tsx`: F2 rename (not Ctrl/Alt/Shift, only when renaming is allowed). `PreviewPlayer.tsx` (not when Ctrl/Alt/Meta or typing): Space play/pause (pan modifier over a zoomed picture), `,` `.` step a frame, `+`/`=` `-`/`_` `0` zoom (only when focus is in the player), Esc leaves add/draw/focus modes; Space/keyup also tracked for panning. `TimelineView.tsx` (focused timeline only, editable): `+`/`-`/`0` zoom, S split (text/music/scene by selection), Delete/Backspace remove, Ctrl+D duplicate, Ctrl+A select all, Esc clear selection, Alt+Left/Right move the selected scene, arrows via `gripKey`, Enter / Shift+Enter in the jump box. Capture-phase or local: `TourOverlay`, `BgAreaHandles` (Esc), `PanelDirect`, `InfoTip`, `ContextMenu`, `ThumbnailDialog`, `LockScreen`, dialogs' Esc (`modal-backdrop onKeyDown`). Ctrl+Z conflicts to keep in mind for H2c: App's undo ignores text fields while TimelineView stops propagation for its own keys. No Cut/Copy/Paste handler exists (no clip clipboard), so those menu items will be omitted and reported in H2a.

- **Detached regions before P2** render a small "X (window)" button that docks back (`AdvancedView.detachedRail`); the full `DetachedRail` (Focus, Dock, section rows) is P2. The old full-height `<Detached/>` is no longer used for regions (still used for sections).
## H2a (task 5)
- **Smaller menu model than section 4.** `MENU_MODEL` lists only commands whose handler exists at App level today (File, Edit, View, AI, Tools, Security, Window, Help). Trim, Timeline, Clip, Playback and Media menus are empty and therefore not in the model; their items are "omitted: reason" in `2026-11-03-ui-command-map.md` and arrive with H6/H7. Component-local keys (preview, timeline) are registered with `local: true` (help/search only, no global binding, excluded from the accelerator-collision test).
- `commandState` needs are a closed list (`NeedKey`); `checked` is supplied by the caller in `CommandContext.checked`, not derived here. The store (`store/commands.ts`) refuses unknown ids; binding happens in H2b.

## H4a (task 10)
- **Header height:** the Windows overlay is `CHROME_H = 49` (the current TopBar height, measured in H1), not 28: the 28 px row only exists after H5, which lowers `CHROME_H`. Pop-out strips use `STRIP_H = 32` (not 24) because the pop-out head still carries Undo/Redo/Dock back buttons.
- **Roles:** only `editor` and `workspace` (pop-outs, extra Browser windows) get the integrated bar; `monitor` windows and the hidden worker keep the OS frame (monitors have no header to drag). Linux is integrated only with `MM_CHROME=integrated`; macOS gets nothing until H4b.
- **Pop-outs learn about the overlay from `navigator.windowControlsOverlay.visible`**, not IPC; only the editor reads `window:info` (build channel for the DEV badge, `integrated`, state).
- **Channels:** `window:state` (editor delivery, booleans), `window:info`, `window:fullscreen`, `window:zoom` (handle, editor sender checked; also allowed in a decoy session so a decoy window looks the same; the decoy channel cap in `test/decoy.test.ts` went 24 -> 27 for them). `view.fullscreen` (F11) added to the registry, command map and View menu model.
- **Zoom:** the header height in CSS px stays 49 at every zoom and the overlay follows (`setTitleBarOverlay`, `overlayHeight`); measured at 150 % and 200 %.
- **Not done here (still H4a-adjacent):** exit-fullscreen is a TopBar button until H5; the right-edge reserve uses `env(titlebar-area-*)`; double-click-maximize and real drag are not testable by CDP.

## H3b (task 9)
- **`MenuBar` is built but not mounted**: the old `TopBar` dropdowns stay until H5/H6 replace the header (plan: "no layout change yet"), so mounting it now would show duplicate menus. It takes already-resolved `{ id, label, items }[]` (from `MENU_MODEL` + `resolveMenu`); H5/H6 wire it. Consequently no in-app check of the bar was possible.
- Pure additions to `shared/menuNav.ts`: `assignMnemonics` (explicit `&X` wins, else first free letter), `mnemonicIndex`, `stripMnemonicMarker`, `stepBar`. Alt tapped alone or F10 focuses the bar; Alt+letter opens that menu; hover switches menus only while one is open; `Popup.onSibling` is wired for Left/Right.
- Alt handling is one capture-phase window listener; the native-menu Alt behaviour is removed separately in H4a.

## H3a (task 8)
- **Flyouts replace inline groups** in both `Menu` (was: non-clickable group header with indented children) and `ContextMenu` (was: click-to-expand inline). Hover or Right opens a flyout; a flyout with only disabled rows (empty Open recent) keeps focus on the parent row.
- **`Menu` and `ContextMenu` keep their props**, so the ~10 other callers are untouched; `ContextMenu` closes on blur of the window as well as outside click/Escape. `placePopover` gained an optional `align: 'right'`; `placeFlyout` is new (right, flips left, clamps).
- **`menuNav` includes the `inBar` rules** (Left/Right at depth 0 give `sibling`) but `Popup.onSibling` is only wired by H3b's `MenuBar`.
- Hover focuses a row only on a real pointer move (a menu that scrolls under a resting pointer must not steal keyboard focus).

## H2c (task 7)
- **Dispatch is pure** (`shared/shortcuts.ts`): table built from `COMMANDS` (non-`local`, minus `NOT_DISPATCHED` = `file.rename`, whose F2 stays in TopBar because only it knows if renaming is allowed). Behaviour kept: text fields skip `edit.*` only; everything needs `unlockedRef`. Small tightening: undo/redo no longer fire while the workspace is locked/gated.
- **Pop-out subset not wired.** `POPOUT_SHORTCUTS` (undo, redo, lock) is defined and tested, but pop-outs have no key handling and forwarding needs new validated `cmd` intents in `shared/uiSync.ts`; left for a task that touches pop-out chrome (H4a).

## H2b (task 6)
- **Registered, not rewritten.** The closures of `projectItems`, `settingsItems` and `viewItems` moved into `appCommands.current` in `App.tsx` (assigned each render below the early returns); `APP_COMMAND_IDS` are bound once at mount (`registerCommands`) and delegate to the latest closure, so no re-registration per render. `store/menuItems.ts` `resolveMenu` turns menu nodes plus `commandState` into the existing `MenuItem[]`; `LEGACY_MENUS` keeps the old Project/Settings/View dropdown layouts (ids only) until H5. TopBar itself is unchanged.
- **Small visible differences:** tooltips of those items now come from the command description (the old long Rename/Project cover/Save-unencrypted titles are shortened); Lock/Mixer/Tutorial/Assistant/Export/Undo/Redo buttons stay TopBar props (their commands are bound too, ready for H2c/H5). `view.focusPreview` still shows "Leave focus" but without the "Esc" label. `CommandContext.locked` is false in this tree (not rendered over the lock screen) and capabilities are not consulted by the legacy menus.
