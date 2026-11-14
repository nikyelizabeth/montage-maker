# UI-builtin-fx-editors-cp3 report
Agent: claude-opus
Result: done (cp1-cp4); two shared UI defects found in the harness and the Edit-menu row moved to follow-up planning/queue/3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu.md

Journey status: Music Studio J1 mixing gains a working stage: add an EQ / compressor to a track, edit it with curve and knobs, presets, A/B, bypass, automation lane; tutorial step "Add an EQ to a vocal" in docs/help/tutorials/first-audio-song.md. No passing journey stage regressed (full npm test green).

## What and why
- cp1: MX5c (c8c7217b) mounts InsertStrip inside "Effects on <track>" (StripSlotsDialog) and already passes `section.sampleRate`; no second surface. Removed the stale add-menu helpers in src/shared/audioInserts.ts (NO_EDITOR_YET, insertTypeInMenu, stripParams, presetInMenu: InsertStrip offers every type and preset since the editor covers them); test/audioInserts.test.ts now asserts every type and factory preset is valid for the menu. New render test: a chip on the mounted strip opens the compressor editor, one knob key gesture = exactly one setInserts undo step, one undo restores it.
- cp2: Ctrl K commands `music.fxOpenEditor` (Open effect editor), `music.fxBypass` (Bypass effect), `music.fxSavePreset` (Save effect preset…), `music.fxCompareAB` (Compare A/B). They act on the effect whose editor is open, else the first editable built-in effect of the selected (else first sounding) track. New fx/fxFocus.ts holds the open-editor focus and hands Save / A-B to the mounted editor (or, when it is not on screen, opens it with a pending action it takes on mount). Bypass is one undo step ("Bypass insert"/"Enable insert"). Tiers secondary, access points recorded (commandOrganisation.ts), command map row, studioNav allowlist, shortcut snapshot (no keys, no menu), `npm run ui:inventory` (260 commands).
- cp3: planning/app/checks/fx-editors-cp3.mjs (desktop mode, fresh isolated profile): EQ + compressor editors in all 7 themes at 1366x768 and 1440x900, Mirage + HC at 150 %, Tab walk, Shift+F10 parameter menu, Presets menu, Ctrl K Open effect editor. Fixes from the shots: the parametric EQ used an auto-fill grid that split each band across rows and cut "Low shelf"/"High shelf" in their lists; now four columns = one band per row (insertStrip.css). Parameter-menu point divided by the root zoom (UI scale) in InsertEditor.
- cp4: docs/help/music/effects.md (editors, knobs, EQ curve gestures, presets, A/B, automation lanes, honest limits), images fx-editor-eq.png / fx-editor-compressor.png via `npm run help:shot`; links from basics.md and help README; presets.md corrected (all types and presets are offered now); tutorial step "Add an EQ to a vocal".
- Placement recorded in planning/design/DESIGN-DECISIONS.md.

## Commits
- af116c4cc cp1
- f92257497 cp2
- 2dc4bf330 cp3
- final commit: cp4 help + report + MAP + follow-up (sha in CODEX-LOG)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/stripSlots.test.tsx test/audioInserts.test.ts test/insertEditor.test.tsx` (cp1): tests 28, pass 28, fail 0.
- `... test/commands.test.ts test/studioNav.test.ts` (cp2, after adding the map row + allowlist): tests 35, pass 35, fail 0. Before: 2 expected failures ("music.fxOpenEditor missing from the command map", "no DAW command is registered before it works").
- `... test/stripSlots.test.tsx test/shortcutSnapshot.test.ts test/insertEditor.test.tsx`: tests 16, pass 16, fail 0.
- `... test/insertEditor.test.tsx test/stripSlots.test.tsx` (cp3 final): tests 15, pass 15, fail 0.
- `npm test` (full, before the last commit, CSS change): tests 4685, pass 4679, fail 0, cancelled 0, skipped 6.
- `npm run typecheck` ok; `npm run build` ok; `npm run lint:boundaries` WARN only on pre-existing items, "ratchet ok"; `npm run docs:map:check` was stale -> `npm run docs:map` regenerated.

## In-app checks (hw.ps1 check planning/app/checks/fx-editors-cp3.mjs <size>)
| Check | 1366x768 | 1440x900 |
|---|---|---|
| EQ editor: 29 params, 8 curve handles, width inside, 0 clipped | yes | yes |
| Compressor editor: 9 params, width inside, 0 clipped | yes | yes |
| Tab walk: Presets, A/B, Reset, HP/LP handles, 6 band nodes, then per band shape/freq/gain/Q, slopes, output | yes | yes |
| Shift+F10 menu: Show automation lane / Reset to default, inside at 100 % | yes | yes |
| Escape on the menu closes only the menu, focus back on the knob, dialog open | yes | yes |
| Presets menu lists factory presets + Save as preset… + Import preset file…, inside at 100 % | yes | yes |
| Ctrl K "Open effect editor" with the dialog closed opens the EQ editor | yes | yes |
| Menus at 150 % inside the window | NO (context menu) | NO (context + Presets) |
| Keyboard-opened menu takes focus | NO | NO |

Shots: planning/app/shots/fx-editors-cp3-{eq,comp}-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png, -{mirage,hc}-150-*, -comp-menu-mirage-150-*, -ctrlk-open-mirage-*.

## Self-check vs planning/designs/concept/MixerV2.png (no editor board exists)
| Element | Board (MixerV2 styling) | App | Status |
|---|---|---|---|
| Panel | dark raised strip panels, thin borders | editor on --surface-raised with border, inside the dialog | fixed (matches) |
| Knobs | round dark knobs, accent arc/pointer | shared Knob, accent pointer | matches |
| Value readouts | mono numerals under controls | mono readouts (ui-counter) | matches |
| Accent | pink accent for active state | curve line, nodes, selected segment buttons in accent | matches |
| EQ layout | n/a | was split bands / cut list text; now one band per row | fixed |
| All themes | n/a | Mirage, Studio, Hardware, Light, Gray, Pink, HC read correctly, curve/nodes visible, focus ring on Presets visible | checked |
| 150 % | n/a | editor fits the width; menus misplaced (shared defect) | MISSING -> 3499uhc |
| Dialog scroll at 1366x768 | n/a | whole dialog scrolls with the EQ open (footer off-screen) | MISSING -> MX5c1a (already queued) |

## Deviations / Codex decisions
- Commands are not in the Edit menu: that needs src/shared/menuModel.ts (outside Owns, menu-path snapshot). Ctrl K only for now; Edit > Mixer submenu is 3499uhc cp3.
- Handlers live in InsertStrip.tsx (StripChips binds them, ref-counted), not store/musicTrackCommands.ts: they need openStripSlots (components/), and store/ must not import components. Same pattern as music.editEffects in Mixer.tsx.
- docs/spec/2026-11-03-ui-command-map.md and test/studioNav.test.ts edited (outside the listed Owns) because the command-registry tests require every new command id there.
- User preset rename/delete/export: not cheap without more UI (confirmation), moved to 3499uhc cp4 (manager decision allowed this).
- Shared defects (src/renderer/src/components/usePopoverPlace.ts, ui/Controls.tsx MenuList) not fixed here (outside Owns, app-wide): 3499uhc cp1/cp2. Help page Limits states them truthfully.

## Not done / follow-ups
- planning/queue/3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu.md (popover zoom, menu focus, Edit > Mixer submenu, user preset rename/delete/export).
- Review 3499uh1 (UIREVIEW-UI-builtin-fx-editors, in queue-hold) can be re-queued by the manager.
- Dirty on entry, not mine, not committed: planning/* logs/check files listed in git status, planning/reports/fidelity/music-arrange-*.png, test/j2kProbe.scratch.test.ts (untracked).
