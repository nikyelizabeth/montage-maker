## STATE (updated 2026-11-13 by claude-opus)
Last commit: (this commit) 3499uhc cp1-cp5 (one code commit: files shared between checkpoints)
Done: cp1 (zoomOf/toCssBox + usePopoverPlace/ContextMenu conversion, InsertEditor local correction removed), cp2 (MenuList ready + ContextMenu focus return), cp3 (Edit > Mixer, snapshot, inventory), cp4 (rename/export/delete own presets), cp5 (harness both sizes 100/125/150 %, shots read, help Limits updated, report)
Next action: none (task done); follow-up queue/3499uhcb-FIX-legacy-popup-ui-scale.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: 3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu
Release: 1.6.11
Lane: A
Size: medium
Depends: UI-builtin-fx-editors-cp3
Owns: src/renderer/src/components/usePopoverPlace.ts, src/shared/popover.ts, src/renderer/src/ui/Controls.tsx (MenuList / Menu / ContextMenu focus and placement only), src/shared/menuModel.ts (one Edit > Mixer submenu only), test/fixtures/shortcut-snapshot.json, test/fixtures/ui-feature-inventory.json (regenerated), planning/reports/UI-FEATURE-INVENTORY.md (regenerated), src/renderer/src/components/music/fx/InsertEditor.tsx (user preset menu entries only), test/, docs/help/music/effects.md, planning/app/checks/fx-editors-cp3.mjs, planning/reports/3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu.md
Must-not-touch: native/, src/main/, INSERT_PARAMS tables, Mixer.tsx / Strip.tsx layout (MX5c1a owns the dialog scroll), styles.css tokens, any qa:ui baseline
Tests: typecheck; test/insertEditor.test.tsx, test/stripSlots.test.tsx, test/commands.test.ts, test/shortcutSnapshot.test.ts, test/menuItems.test.ts, the menu/popover tests under test/ (Grep usePopoverPlace / placePopover / MenuList); harness planning/app/checks/fx-editors-cp3.mjs at 1366x768 and 1440x900; full npm test + build before the last commit (shared UI change)
Patent: none known
Output: see CODEX-LOG (single commit for cp1-cp5)

## Goal
Fix the two shared UI defects UI-builtin-fx-editors-cp3 found with real harness numbers, and finish its two leftover items. Evidence: planning/reports/UI-builtin-fx-editors-cp3.md, shots planning/app/shots/fx-editors-cp3-comp-menu-mirage-150-*.png.

## Checkpoints
1. **Popovers under the UI scale.** The UI scale is a CSS zoom on the root (appearance.ts `root.style.zoom`). Chromium reports getBoundingClientRect / clientX in window px, but usePopoverPlace writes them back as fixed `left`/`top` CSS px, which are zoomed again: at 150 % a menu lands at 1.5 x its place (measured: compressor knob at window x 424 / y 619, its menu at 656 / 1039, outside a 1440x900 window; the shared Presets menu also outside at 1440x900). Convert in one place (anchor rect and window size into CSS px by dividing by the root zoom, or the result back), keep placePopover pure. Then remove the local `rootZoom()` correction in fx/InsertEditor.tsx only if ContextMenu's anchor gets the same conversion centrally (one implementation, not two). Done when: a pure test of the conversion passes, and fx-editors-cp3.mjs reports `compMenu150.inside` and `compPresets150.inside` true with the menu within 40 px of its control at 1366x768 and 1440x900, and 125 % too.
2. **Keyboard-opened menus take the focus.** MenuList focuses its start item in a passive effect while usePopoverPlace still has `visibility: hidden` (first placement), so the focus stays on the trigger: Shift+F10 on a knob then arrows move the knob, and Escape closes the whole dialog. Focus the start item once the popover is visible (after placement). Done when: the harness reports `focus: "menuitem"` for Shift+F10 and Presets in both editors, a render test asserts it, and Escape closes only the menu (focus back on the knob, dialog still open).
3. **Edit menu row for the effect commands.** Add an Edit > Mixer submenu (menuModel.ts) with Effects and sendsâ€¦, Open effect editor, Bypass effect, Save effect presetâ€¦, Compare A/B (music.editEffects, music.fxOpenEditor, music.fxBypass, music.fxSavePreset, music.fxCompareAB), hidden outside Music / Music Video like the other music rows. Update shortcut-snapshot.json (menu paths only; no keys), `npm run ui:inventory`. Done when: commands/menuItems/shortcutSnapshot tests pass and the Edit menu shows the submenu in Music Studio (one harness shot).
4. **User presets: rename, delete, export** in the editor's Presets menu, through the existing window.api.audio.insertPresets bridge (no new IPC). Each is offered only on the profile's own presets; delete asks for confirmation. Done when: insertEditor tests cover each entry with a stub bridge, and docs/help/music/effects.md drops the "not in the editor yet" line.
5. Self-review (no separate UIREVIEW, owner rule 2026-11-13 03:33): re-run fx-editors-cp3.mjs at both sizes, Read the 150 % menu shots and one Edit menu shot, fidelity table in the report; update docs/help/music/effects.md Limits (remove the 150 % / focus lines once fixed).

## Manager decisions (already made by claude-opus, 2026-11-13, UI-builtin-fx-editors-cp3)
- The effect commands are bound by StripChips (ref-counted) while a mixer strip is mounted, like music.editEffects (Mixer.tsx); store/ never imports components.
- Commands act on the open editor's effect, else the first editable built-in effect of the selected (else first sounding) track; Save / A-B open that editor first when it is not on screen (fx/fxFocus.ts pending action).
- The parametric EQ editor uses four columns (one band per row); other effects keep the auto-fill grid.
- The popover fix is central (usePopoverPlace / ContextMenu), never per component; InsertEditor's local correction is the interim.

## Commit rule
One commit per checkpoint that passes its done-when, subject ending `(Claude)`; report + CODEX-LOG line in the last commit. New planning files with `git add -f`.
