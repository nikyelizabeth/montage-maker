# UI-builtin-fx-editors — report
Agent: claude-opus
Result: partial (cp1 + cp2 done; cp3 moved to planning/queue/3499uhb-UI-builtin-fx-editors-cp3.md, waits for MX5c)
Date: 2026-11-13

Journey: no change for users yet. The editors are built and tested, but InsertStrip (their host) is still not mounted in the app: mounting it on the mixer strip is MX5c-strip-insert-send-slots-ui (still in planning/queue, owns Mixer.tsx/Strip.tsx). No passing journey stage regressed.

## Correction to the earlier waiting reports
The 2026-11-12 reports listed MX5c as done. It is not: planning/queue/MX5c-strip-insert-send-slots-ui.md is still `Status: queued`, and no CODEX-LOG line marks it done. The two dependencies this session needed for code (NATIVE-builtin-fx-parametric-eq, FEATURE-builtin-fx-automation-presets + presets IPC) are done (CODEX-LOG 2026-11-13).

## What / why
- cp1 generic editor (commit 2fb0f06d)
  - `src/renderer/src/components/music/fx/InsertEditor.tsx`: the editor for every built-in type, generated from `INSERT_PARAMS`: one control per parameter (labels, units, ranges, choices from the shared table), dry/wet, preset menu (this type's factory presets + the profile's user presets through `window.api.audio.insertPresets`; Save as preset…, Import preset file…), A/B compare, Reset, and a parameter menu (right-click or Shift+F10) with Show automation lane / Reset to default.
  - Knobs use the automation-lane scale (`paramToNorm`/`normToParam`): Hz/ms/s ranges of a decade or more turn logarithmically, the same as their lanes. A knob changes locally while dragged or keyed and commits once at pointer/key release = one `setInserts` command = one undo step.
  - `fx/insertEditorModel.ts` (pure: names, value text, A/B, presets, lane command), `fx/insertLanes.ts` (creates `insertParam`/`insertMix` lanes at the playhead; chain target `@master` -> lane target `master`).
  - InsertStrip docks the editor under the open insert and now offers every type and every factory preset (the old sliders could not reach choices/appended parameters; the editor can).
- cp2 EQ editor (commit f27913e4)
  - `src/shared/music/eqCurve.ts`: response of the parametric EQ with the engine's design (RBJ bell/shelf/notch, Butterworth HP/LP with a first-order stage for odd orders, same clamps as `BuiltinEq.h`/`Bq`).
  - `fx/EqCurve.tsx`: response curve, 6 band nodes (drag = frequency/gain, wheel or Alt-drag = Q; keyboard Left/Right frequency, Up/Down gain, PageUp/PageDown Q, Shift fine, Home band defaults), HP/LP handles; one commit per gesture. No spectrum: the engine does not provide one.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx test/eqCurve.test.ts`: tests 11, pass 11, fail 0.
  - every one of the 13 types: one control per parameter + dry/wet; a held-key knob gesture = exactly one change, accepted by `changeInsert`.
  - choices are lists (saturation mode), A/B (B starts as a copy, switching back = one change), Reset, parameter menu (lane for b2gain and dry/wet, disabled for delay sync), presets (factory + user of the type only), EQ curve keyboard gestures commit once, insertLaneCommand (one lane per key, not for non-automatable).
  - eqCurve: bell +6 dB @ 1 kHz Q 1 within 0.1 dB of the analytic RBJ response at the native test's 10 frequencies; HP/LP slopes, shelves, notch and output gain within the native dsp_test tolerances; defaults and all-off flat to 1e-9.
- `test/audioInserts.test.ts` + `test/insertPresets.test.ts`: pass (25 with the editor test in the same run, 0 fail).
- `npm run typecheck`: clean.
- Full `npm test`: tests 4611, pass 4605, fail 0, skipped 6 (CSS changed: full suite run as required).
- `npm run docs:map`: MAP regenerated (was stale).
- No build run: the build/final checks belong to the last commit of the follow-up.

## Not done (moved to 3499uhb)
- Mount check + project sample rate into InsertStrip (after MX5c), stale helpers in audioInserts.ts (`NO_EDITOR_YET`, `stripParams`, `presetInMenu` no longer used by InsertStrip; outside this task's Owns).
- Commands "Open effect editor", "Bypass effect", "Save effect preset…", "Compare A/B" (need the mounted strip's "open insert" and handler files outside this task's Owns).
- Harness shots in 7 themes x 2 sizes, keyboard walk, self-check table vs MixerV2.png, DESIGN-DECISIONS entry, help page + tutorial "Add an EQ to a vocal": impossible without the editor being reachable in the app (a help page with fake shots would break the honest-docs rule).
- User preset rename/delete/export in the editor menu (the bridge exists).

## Codex decisions
- Partial instead of waiting: cp1/cp2 do not need the mount and are fully testable; cp3 is the part that needs MX5c.
- Knobs on the lane scale, choices as native select lists, A/B as unsaved view state, EQ shape/on-off through the generic "Band n shape" lists (listed in the follow-up's Manager decisions).
- InsertStrip ignores `insertTypeInMenu`/`presetInMenu` instead of editing them (audioInserts.ts is outside Owns); cleanup in the follow-up.

## Deviations
- `UIREVIEW-UI-builtin-fx-editors` (3499uh1, queue-hold) should stay held until 3499uhb is done.

Commits: 2fb0f06d (cp1), f27913e4 (cp2), report commit (MAP, report, follow-up, log).

## Re-promotion 2026-11-21 (claude-opus)
- The runner promoted this task again. cp1/cp2 landed in 2fb0f06d2/f27913e43; cp3 was finished by the follow-up UI-builtin-fx-editors-cp3 (af116c4cc..db424ec05, report Result: done) and the review UIREVIEW-UI-builtin-fx-editors passed (eca351e57). `git merge-base --is-ancestor db424ec05 HEAD` = yes (HEAD 71e21159c). Closed without code changes; nothing redone or reverted.
- Re-check on current develop: `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx` -> tests 16, pass 16, fail 0; `test/eqCurve.test.ts` -> tests 3, pass 3, fail 0.
- Agent: claude-opus. Result: done.
