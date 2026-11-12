# Screen reader support (Narrator, NVDA)

Status: foundation (1.6.11). macOS VoiceOver is noted but unverified. Owner approved 2026-11-12.

## Audit method and findings (2026-11-12)
- axe-core (MPL-2.0, already a devDependency) runs two ways: `npm run qa:ui` (real Chromium, every page/theme/size; serious+critical = fail, includes colour contrast and landmark rules) and jsdom unit tests (`test/a11yKeyboard.test.tsx` for Home/unlock/name prompt/Dialog, `test/a11ySharedControls.test.tsx` for the shared controls).
- Shared controls already meet the rules below: `Fader`/`Knob` are `role=slider` with name, value, range and `aria-valuetext`; `Combobox` is `role=combobox` + named listbox; `MenuList` is `role=menu` with `menuitem`/`menuitemcheckbox` and `aria-checked`; `Toolbar` is `role=toolbar` with a roving tab stop and named icon buttons; `Menu` buttons carry `aria-haspopup`/`aria-expanded`; `Dialog` traps and restores focus.
- Not yet verified with a real screen reader: Narrator/NVDA speech, the Electron accessibility tree dump, canvas widgets (timeline clips, piano roll, arrangement). These are the per-studio follow-ups below.
- Result of this pass: no serious/critical axe violation in the shared controls; no shared component needed a code fix.

## Rules (every new or changed UI)
1. Every control has an accessible name, a role and its state (pressed, expanded, checked, selected, disabled, value).
2. Landmarks: the shell exposes one `main`, `navigation`/`toolbar`/`menubar` regions with names; panels are named regions.
3. Focus order follows visual order; one tab stop per composite widget (toolbar, menu, tabs, grid) with arrow-key roving.
4. Live regions: notices/toasts `role=status` (errors `role=alert`); progress (export, import), record state and save state are announced politely; never announce every tick.
5. Dialogs trap Tab, restore focus to the opener, close on Esc (except danger dialogs by design).
6. Custom canvas/pointer widgets (timeline, mixer faders, piano roll, arrangement) expose an ARIA equivalent (slider, grid/listbox of clips or notes) with keyboard operation and a text value.
7. No information by colour alone (state also has text, icon shape or `aria-*`); focus ring always visible.
8. Icon-only buttons use `aria-label`, decorative icons `aria-hidden`.

## Gate
Every new/changed UI keeps zero critical (and zero serious) axe violations in `npm run qa:ui` and in the unit tests; UIREVIEW checks it.

## Follow-ups (per studio, 1.6.12+)
Queue-b files `3600sr1`..: Video timeline, Music mixer + piano roll + arrangement, Library, Browser chrome, Preferences/Home; each ends with a Narrator and NVDA walkthrough noted in its report.
