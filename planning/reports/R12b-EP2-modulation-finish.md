# R12b-EP2-modulation-finish

Agent: claude-opus
Result: partial. cp1 is done in shared code; the plugin host does not report parameter names yet. cp3 code and tests are done, but its in-app shots are blocked by a crash already on develop. cp2 (follower in the engine) has not started. The rest is in follow-up queue/3712db; the crash fix is queue/3712da1.

## Journey status
- Music Studio: **regression found that was already on develop (not from this task):** creating a new music project blanks the window (React #185). Cause: lane B 06e3de4dd (REACH-22) added `useSyncExternalStore(subscribeBindings, getBindingsVersion)` at the top of `App` (src/renderer/src/App.tsx:486). A command register/unregister in an effect cleanup (`registerCommands` -> `endBatch`, store/commands.ts:38) then re-renders App in a loop. Stack: forceStoreRerender <- endBatch <- commitHookEffectListUnmount. Evidence: the existing `mixer-modulation.mjs` passed at efb7d9303 and now fails at setup. It still fails with my Arrangement change switched off. Fix task: **queue/3712da1-FIX-app-command-bindings-render-loop.md** (Status: ready, sorts next).
- Modulation journey: unchanged apart from the additions below.

## What / why
- **cp1 Plugin parameter picking** (commit 883c48599):
  - `modTargetOptions(s, pluginParams?)` lists each hosted slot's parameters as "<Track> · <Plugin> · <name>". It takes the same `PluginParamInfo` list as the slot's "Automate <parameter>" menu (`automateSlotEntries`). It ignores invalid or duplicate ids and lists at most 512 per slot.
  - Parameters that already have a lane or an assignment on the slot are always listed, as "Parameter <id>" when no name is known, so an assigned target keeps its row.
  - New targets get `base: 0.5`. Plugin parameter targets get a **Base** slider (0..100 %) on its own row under Depth.
  - Limit (stated in help): the host does not send a plugin's parameter list to the UI yet, and `automateSlotEntries` gets an empty list today. So in the app, the picker shows only parameters that already have lanes. Sending the list needs plugin-host + main + preload changes outside this task's Owns, and it is plugin-controlled data crossing a process boundary → follow-up 3712db cp1 (with a senior-engineer design review).
- **cp3 Arrangement overlay** (this commit):
  - `modulationOverlays(s)` (shared) maps lane id → `{ names, curve }`. The curve is the lane exactly as `applyModulation` writes it for the engine. Only lanes that are really modulated get an entry, named by the modulators that play. Off, removed or over-budget modulators are not named.
  - `modulationOverlay.tsx` adds `ModulationOverlayLine`, a read-only dashed polyline in `--text`. It is sampled every 2 px, at most 8000 vertices, with `snapshotValueAt`, which is the engine's evaluator. It also adds `ModulationChip` ("Modulated by A", "A and B", "A, B and N more").
  - `AutomationLane` gets an `overlay` prop, drawn in its SVG after the lane line. `Arrangement` memoises the overlays per section and mounts the chip in the lane header plus `data-modulated` on the row.
  - Help: the overlay is explained; offline help regenerated.

## Codex decisions / deviations
- **Deviation (Owns):** cp3 cannot appear without mounting it, so I made minimal edits to `Arrangement.tsx` (+import, one memo, 3 lines in the lane row) and `AutomationLane.tsx` (one optional prop, one line). Both are outside the task's Owns. All logic is in owned files.
- I did not do cp2 in this session. It needs engine/Main.cpp edits (outside Owns) plus native build and RT soaks. It moves to 3712db with a widened Owns.
- Base slider placement: on its own row under Depth, so Depth | Response | Remove keep their columns and the DOM order matches the visual order.

## Commits
- 883c48599 cp1
- (this commit) cp3 code + tests + check script + follow-ups

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/modulation.test.ts test/modulationEngine.test.ts test/modulationOverlay.test.ts test/automationPlugin.test.ts`: **tests 27, pass 27, fail 0**. New tests:
  - "a plugin parameter picked by name from the option list reaches the engine on the slot position with its id"
  - "overlay: only the modulated lane, the same curve the engine plays, named by its playing modulators"
  - "chip text"
  - "the lane renders the overlay over its own line, and the chip" (server-rendered markup; square LFO levels checked against `valueToY`)
- `npm run typecheck`: clean.
- Full suite (dot reporter, same command as `npm test`): **1 failure, not from this task:**
  `✖ every planning/app/checks/*.mjs has a // check: registry tag — untagged check files: _tmp-reach19-diag.mjs`
  That file is an untracked lane B diagnostic that appeared in lane A's planning/app/checks during this session (the hw-lock log showed "waiting for lane B (check planning/app/checks/_tmp-reach19-diag.mjs)"). It is not committed. Manager: delete `planning/app/checks/_tmp-reach19-diag.mjs`.
- `npm run build`: ok.

## In-app checks
- New `planning/app/checks/mixer-modulation-overlay.mjs`. It checks:
  - two pan lanes;
  - Left has the chip "Modulated by Wobble" and an overlay with more than 50 vertices drawn after the lane line;
  - Right has neither;
  - the square wave shows two levels;
  - the chip stays inside the header;
  - shots in 7 themes.
- Result 1366x768: **FAIL at setup** (blank window, React #185, see Journey status). Shots were not taken, so the visual check is deferred to 3712db cp3 after 3712da1.

## Not done (→ queue/3712db-R12b-EP2-modulation-finish-b.md)
- Host parameter list (names) for the Automate menu and the Modulate picker.
- Audio follower in the engine (rt_test fixtures, test:rt 0/1/3 workers, offline = real-time, dialog offers Follower).
- Overlay shots in 7 themes x 2 sizes, read and fixed; help image.

## Re-promoted after completion (2026-11-20, Agent: claude-opus)
The runner promoted this task again. Every checkpoint is already on HEAD through its follow-ups:
- cp1 plugin parameter picking: 883c48599 (picker + Base), 43d546d92 (host parameter list, 3712db).
- cp2 audio follower in the engine: a9e0c4272 (protocol 33 `follow`, rt_test testFollower ALL PASSED at 0/1/3 workers, blocks 64/128/333/480 bit-identical, offline == real-time) + 66c3c7788 (dialog offers Audio follower) from 3712dbb.
- cp3 arrangement overlay: 484d2db57 (overlay + chip) + 397a858b0 (harness passAll 1366x768 and 1440x900, 7 themes, shots read).
Re-run on HEAD e191745cb: `node --import ./test/ts-hooks.mjs --test test/modulation.test.ts test/modulationEngine.test.ts test/modulationOverlay.test.ts test/modulationFollower.test.ts` -> tests 30, pass 30, fail 0. No code change, no new queue file (remaining effect/master targets are queue/3712dbc, UIREVIEW queue/3712dbb1).
Result: done.

## Dirty on entry (not committed by me)
Many planning/ files (AGENT-PROMPT.md, CODEX-LOG-C.md, CODEX-TASK-C.md, CURRENT-RULES.md, MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md, planning/app/checks/*.mjs and planning/app/shots/* of other tasks), plus untracked test/j2kProbe.scratch.test.ts and test/tmpMeasureFrameDrift.test.ts.
