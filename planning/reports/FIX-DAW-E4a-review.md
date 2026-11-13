# FIX-DAW-E4a-review: plugin slot settings UI, fix round for UIREVIEW-DAW-E4a

Agent: claude-opus
Result: done

## Journey status
Music Studio songs with missing, other-version, unreadable or damaged plugin slots open and play as before (no change to what is saved or which actions a slot offers). Now: the slot action panels open inside their slot and are visible and focused at 1366x768, a damaged slot looks like a problem, and a missing plugin is visible in the mixer strip without opening the dialog. No journey stage regressed.

## What changed and why (touched modules)
- `src/renderer/src/components/music/PluginSlotsDialog.tsx`: M1 the Relink / Save preset / Load preset panel renders inside the `<li>` of the slot that asked (was at the dialog bottom, below "Add effect"); M2 corrupt / newer rows are a shared `Notice tone="warn"` with a heading ("Damaged plugin slot" / "Plugin slot from a newer version"), class `is-problem`, still no buttons; L5 an effect that is not processing dims its Dry/wet with `--state-disabled-opacity` (still operable, same rule as the instrument level); the scan list it reads is passed to the shared cache for the mixer.
- `src/renderer/src/components/music/PluginSlotSettings.tsx`: M1 the panel scrolls itself into view (`block: 'nearest'`) and focuses its first control (Relink: first Relink button, else Cancel; Load: the preset list once listed; Save: the name field); Cancel and a finished action hand focus back to the slot's ⋯ button; title names the slot when the plugin is in the chain more than once ("Load preset into MirageStubGain (slot 3)"). L1 the notice button sits on its own line. L4 one action row for all panels (primary, then Cancel; Save is a form around the whole row).
- `src/shared/plugins/slotActions.ts`: pure `slotPanelTitle()` and `unreadableSlotHeading()`. Labels in rows / slot menu unchanged.
- `src/renderer/src/store/plugins.ts`: M3 `pluginChips(raw, runtime, maxHosted, installed)` adds `status` (slotView's) when the installed list is known; missing / corrupt / newer count as not processing; `chipProblem()`; `chipTitle()` says "Missing plugin: <full name>. Audio passes through.", "Damaged plugin slot (...)", "...: plugin slot from a newer version...", "...: saved settings from another version, not applied", and "+n" counts missing / could not be read. `useInstalledPlugins()` / `setInstalledPlugins()`: one module cache filled from the existing `plugins:list` (editor window only, refreshed on `onChanged`), no new IPC.
- `src/renderer/src/components/music/Mixer.tsx`: insert chips get class `problem` (⚠ + warn edge) or `differs` (amber dot) and `data-status`.
- `src/renderer/src/styles.css`: plugin slot / chip rules only, tokens only (`--space-*`, `--border-thin`, `--warn`, `--font-xs`).
- `src/shared/plugins/pluginState.ts`: L2 `STATE_NOT_RESTORED_NOTICE` starts lower-case, so main's "<Name>: the saved settings ..." matches the version-differs notice.
- `src/shared/commands.ts`: L3 Ctrl K labels "Apply saved plugin settings" / "Discard old plugin settings" (ids unchanged). `docs/spec/2026-11-03-ui-command-map.md` updated. `test/fixtures/shortcut-snapshot.json` holds no labels (nothing to change). `npm run ui:inventory` regenerated test/fixtures/ui-feature-inventory.json, planning/reports/UI-FEATURE-INVENTORY.md and planning/design/UX-ORGANISATION-MAP.md (label change only, 4/8/8 lines).
- Help: docs/help/music/plugins.md (mixer chip marker, damaged / newer slot, panel opens inside the slot, new Ctrl K labels); image plugins-missing-relink.png replaced by the 1366x768 Mirage harness shot via `npm run help:shot`.
- Review harness planning/app/checks/uireview-daw-e4a.mjs extended (five-state chain kept): panel position / on-screen / focus checks without the harness scrolling the panel itself, Cancel focus check, mixer chip status checks, `mixer-chips-<mirage|light|hc|pink>` shots.

Fix decisions (recorded for the re-review): the in-row buttons and slot menu keep the short labels "Apply saved settings" / "Discard old settings" (the plugin is named in the row; only Ctrl K reads them out of context). A missing / unreadable chip is crossed out like other not-processing chips plus the ⚠ marker. The installed-list cache in store/plugins.ts is a small addition beyond "pluginChips status only": the checkpoint requires the scan cache in the mixer, and this reuses the existing `plugins:list` once instead of one call per strip.

## Tests (real output)
- `npm run typecheck`: clean (twice, last after all edits).
- `node --import ./test/ts-hooks.mjs --test test/pluginSlotActions.test.ts test/pluginSlotStore.test.ts test/commands.test.ts test/pluginStateRelay.test.ts test/pluginSlotPanels.test.tsx`: `tests 42 / pass 42 / fail 0`.
  - New test/pluginSlotPanels.test.tsx (jsdom, the real dialog): M2 rows are warn Notices with heading and no buttons; L1 button block; L5 dimmed Dry/wet on the missing slot; M1 Load preset inside slot c's row, title "(slot 3)", focus on the preset list, action row [Load preset, Cancel], Cancel returns focus to that slot's ⋯; Relink inside slot d's row "(slot 4)" focused on the first Relink; Save preset in slot a's row focused on the name, row [Save preset, Cancel].
  - pluginSlotStore: new chip status test (ok / version-differs / missing / corrupt, no status before the list is known, tooltips, "+2 more inserts, 1 missing, 1 could not be read").
  - pluginSlotActions: command labels say "plugin" and map to the short in-row labels.
- Full `npm test`: first run exit 1, the failing test was in the truncated part of the output and could not be named. Rerun with the dot reporter: no failures. Third run with spec saved to %TEMP%: `tests 4019 / pass 4016 / fail 0 / cancelled 0 / skipped 3`. (Both runs include the untracked scratch file test/j2kProbe.scratch.test.ts that was already in the tree; not mine.)
- `npm run build`: ok. `npm run docs:map` + `docs:map:check`: "docs/MAP.md is current."

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e4a.mjs`: `uireview-daw-e4a: 40/40 as expected` (first review: 27/28). Key lines:
- `1366x768 relink panel in the missing slot's row, on screen, focused {"inRow":"uir-missing","top":463,"bottom":589,"vh":768,"visible":true,"focusIn":true,"focus":"plugin-panel-cancel","title":"Relink Studio Plate Reverb"}`
- `1366x768 Cancel returns focus to the slot menu`
- `1366x768 load preset panel in the first slot's row, on screen, list focused {"inRow":"uir-other",...,"visible":true,"focus":"plugin-preset-pick","title":"Load preset into MirageStubGain (slot 1)"}` — the first review's "Unconfirmed" item (Load preset from the ⋯ menu not detected at 1366) now opens every time at both sizes.
- `mixer chip shows the missing plugin`: `Studio Plate Reverb` chip `mx-chip off problem`, title "Missing plugin: Studio Plate Reverb. Audio passes through."; first chip `mx-chip differs`; "+3" `problem`, "3 more inserts, 1 could not be read, 1 not running".
- Ctrl K lists "Apply saved plugin settings" and "Discard old plugin settings".

## Before / after (images Read)
| Element | Before (first review shots) | After | Shots read |
|---|---|---|---|
| M1 Load preset panel | at the dialog bottom, off-screen at 1366, focus stayed on ⋯ (loadpreset-mirage-1366 before) | inside slot 1's row right under its notice, visible, preset list focused (pink focus ring), title "(slot 1)" | loadpreset-mirage-1366 |
| M1 Relink panel | dialog bottom | inside the missing slot's row, Cancel focused | relink-light-1366 |
| M1 Save preset panel | dialog bottom | inside slot 1's row, name focused, [Save preset][Cancel] | savepreset-pink-1920 |
| M2 damaged row | plain text, no ⚠, no border (states-end-mirage-1366 before) | warn Notice, ⚠, bold "Damaged plugin slot", warn row border | states-end-hc-1366, savepreset-pink-1920 |
| M3 mixer chips | "Studio ..." chip identical to the running chip | "● Mira…" amber dot, "⚠ Stud…" crossed out in warn, "⚠ +3" | mixer-chips-light-1920, loadpreset-mirage-1366 (docked mixer), states-end-hc-1366 |
| L1 notice buttons | inline after the last word | own line under the text | all of the above |
| L2 casing | "...: The saved settings..." | "MirageStubGain: the saved settings of this plugin could not be restored." | states-end-hc-1366 |
| L4 action rows | Save stacked, Load side by side without gap | both [primary][Cancel] with the same gap | loadpreset-mirage-1366, savepreset-pink-1920 |
| L5 Dry/wet of the missing slot | full colour | dimmed (state-disabled opacity) | relink-light-1366, states-end-hc-1366 |
Themes seen: mirage, light, hc, pink; sizes 1366x768 and 1920x1080. All 90+8 shots re-shot by the harness.

## Not done / noted
- L6 (whole dialog scrolls, title scrolls away at 1366x768) belongs to the shared Dialog: not patched here (manager decision). For the design-system owner.
- L7 relink wording: unchanged (optional; the empty text already says what to do).
- The "+n" tooltip still counts an unreadable 5th slot as "not running" too (existing hosted-limit count, slotPlan rules not touched).
- One commit for all five checkpoints instead of one per checkpoint: the checkpoints share the same files (dialog, panel, CSS) and the harness/full test ran once over all of them.

## Follow-ups
- planning/queue/3540a1b-UIREVIEW-DAW-E4a-fix.md (Opus re-review; review-loop cap: may not queue another fix, leftovers go to queue-hold).

## Commits
- see CODEX-LOG line (this task's single commit).
