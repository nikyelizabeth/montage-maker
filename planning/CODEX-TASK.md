## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) 1.6.11 plugins: FIX-DAW-E4a-review ... (claude-opus)
Done: cp1 M1, cp2 M2, cp3 M3, cp4 L1-L5, cp5 evidence + help + re-review queue file
Next action: none; re-review planning/queue/3540a1b-UIREVIEW-DAW-E4a-fix.md runs next
Failing: none (full npm test 4019/4016 pass, 0 fail, 3 skipped)
Files in progress (uncommitted): none of this task (pre-existing dirty files left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-DAW-E4a-review
Release: 1.6.11
Lane: A
Size: medium
Depends: UIREVIEW-DAW-E4a
Owns: src/renderer/src/components/music/PluginSlotsDialog.tsx, src/renderer/src/components/music/PluginSlotSettings.tsx, src/renderer/src/components/music/Mixer.tsx (insert chip status only), src/renderer/src/store/plugins.ts (pluginChips status only), src/shared/plugins/slotActions.ts, src/shared/plugins/pluginState.ts (notice wording only), src/shared/commands.ts (labels of music.pluginApplySaved / music.pluginDiscardOld only), docs/spec/2026-11-03-ui-command-map.md (those two labels), test/fixtures/shortcut-snapshot.json (those two labels), src/renderer/src/styles.css (plugin slot rules only, tokens only), test/plugin*.test.ts, test/plugin*.test.tsx, docs/help/music/plugins.md (+ its images), planning/app/checks/uireview-daw-e4a.mjs, planning/app/checks/daw-e4a2-plugin-state.mjs, planning/app/shots/*, planning/reports/FIX-DAW-E4a-review.md, planning/queue/3540a1b-UIREVIEW-DAW-E4a-fix.md, planning/reports/UI-FEATURE-INVENTORY.md
Must-not-touch: native/**, src/main/** (no IPC change needed), the plugin state format / slot model (readSlot, slotView rules, relinkCandidates rules), the shared Dialog / Notice components (L6 is noted only), built-in insert DSP, stable install and its data
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/pluginSlotActions.test.ts test/pluginSlotStore.test.ts test/commands.test.ts + any test you change; full npm test + npm run build before the last commit (CSS rule, manager 2026-11-10)

## Goal
Fix the medium findings of planning/reports/UIREVIEW-DAW-E4a.md (read its difference table first) in the plugin slot settings UI added by DAW-E4a2, plus the cheap low ones in the same files. UI only. No change to what is saved or to which actions a slot offers.

## Checkpoints
1. **M1, panels next to their slot.** Relink / Save preset / Load preset open directly under the slot row that asked (inside that `<li>`, or right after it), not at the bottom of the dialog. On open, the panel scrolls into view and focus moves to its first control (Relink: first "Relink" button, or the empty-state text's Cancel; Load: the preset Select; Save: the name field as today). When the dialog has several slots of the same plugin, the title names the slot (e.g. "Load preset into MirageStubGain (slot 3)"). Cancel returns focus to the slot's â‹¯ button. Also check the "Unconfirmed" item: at 1366x768, "Load plugin preset..." from the â‹¯ menu opens the panel every time. Done when: a unit/render test shows the panel renders inside or right after the requesting slot's row with the slot named, and the review harness at 1366x768 shows each panel visible without a manual scroll (Read the shots).
2. **M2, damaged slot styled as a problem.** The corrupt / newer slot row uses the shared `Notice tone="warn"` (âš , warn border) like the other states, with a short heading line ("Damaged plugin slot" / "Plugin slot from a newer version"). Keep it unchanged and not editable (no Remove, no new actions; keeping data wins). Done when: a render test shows the corrupt row has the warn notice, and states-end shots in mirage, light and hc show it styled like the others.
3. **M3, missing plugin visible in the mixer strip.** A strip insert chip for a slot whose `slotView` status is missing (also corrupt / newer) shows a problem marker using the status language of PluginsV1 (amber/red dot or âš  via tokens) plus a tooltip ("Missing plugin: <name>. Audio passes through."). Version-differs gets a subtle marker too. `pluginChips` needs the scan cache (installed list) the dialog already reads. No new IPC. Done when: a store test shows chip status for missing / version-differs / ok, and a mixer-strip shot (1366 + 1920, mirage + light + hc) shows the marker.
4. **Lows, cheap in the same files.** L1: put the notice action button on its own line (or right-aligned), no inline wrap. L2: one casing ("<Name>: the saved settings ..." for both). L3: Ctrl K labels "Apply saved plugin settings" / "Discard old plugin settings" (update command map doc + shortcut-snapshot labels additively; ids unchanged). L4: one action row style for both preset panels (primary then Cancel, shared spacing). L5: dim a not-processing effect's Dry/wet like the instrument level (`--state-disabled-opacity`), still operable. Skip any that turns out not to be cheap and say so in the report. Done when: the tests above pass and the shots show them.
5. **Evidence + help.** Re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e4a.mjs`. Extend it only to shoot the new panel placement and chip markers; keep its five-state chain. Read before/after images for every changed element in mirage, light and hc at 1366x768, plus at least one other theme and 1920x1080. Write a before/after table in the report. If the in-app look changed, update docs/help/music/plugins.md images via `npm run help:shot`. Then write `planning/queue/3540a1b-UIREVIEW-DAW-E4a-fix.md`, with the same structure as the UIREVIEW-DAW-E4a task (template planning/templates/UIREVIEW-TEMPLATE.md; Status: queued, Model: opus, Agents: claude-opus, Depends: FIX-DAW-E4a-review, Owns: planning/reports/UIREVIEW-DAW-E4a-fix.md, planning/app/shots/uireview-daw-e4a-*). Review-loop cap: that re-review may NOT queue another fix; leftovers go to queue-hold. Report, CODEX-LOG line, STATE, Status done.

## Manager decisions (made by the reviewer, keep them)
- No board exists for the slot dialog. Status language comes from PluginsV1 (dot + word, amber/red for problems); the layout stays the existing slot row.
- Damaged / newer slots stay unchanged and not editable (no Remove added): keeping data wins over convenience.
- Relink candidates stay as spec section 10 says (same id, then name + vendor, then name, then vendor; same category). Only wording may change (L7 optional).
- L6 (whole dialog scrolls, title scrolls away at 1366x768) belongs to the shared Dialog. Do not patch it locally; note it in the report for the design-system owner.
- The review harness `planning/app/checks/uireview-daw-e4a.mjs` is review tooling; the fix may extend it.

## Platform fit
Reuses: shared Notice / Button / Menu / Section / Select / TextField, Mixer insert chips, command registry, design tokens. Registers: nothing new (two label changes). Specialised: none. New shared pattern: no.

## Commit rule
"1.6.11 plugins: FIX-DAW-E4a-review ... (claude-opus)" with the Co-Authored-By line; one commit per checkpoint; STATE updated before each.
