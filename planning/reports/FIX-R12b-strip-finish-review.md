# FIX-R12b-strip-finish-review — De-esser editor review fixes

Agent: claude-opus
Result: done
Journey status: Music Studio mixing journey (insert a de-esser on a voice, tune it, export) unchanged and still passing end-to-end (export s-burst -4.68 dB, voice 0.000 dB); tuning is now possible by eye (live GR).

## What / why
Fixes all five rows of planning/reports/UIREVIEW-R12b-strip-finish.md.

| # | Review row | Fix |
|---|---|---|
| 1 (medium) | De-esser had no live gain-reduction meter | The engine already reports GR per insert position (`Dsp.h deEss` stores `m.grDb`; `takeInsertGr` sends `gr[]` per track in each meters event). The renderer only kept the worst value per strip, and the effects dialog passed no `grDb` at all (the Compressor's meter was always "–"). Now `store/trackMeters.ts` keeps the latest `gr[]` per track (`insertGrOf` / `useInsertGr(track, pos)`), `InsertStrip` feeds it to `FxVisual` per chain position, and `FxVisual` shows the shared `GrMeter` beside the de-esser readout. No native change needed, so no `3712b1b-NATIVE-deesser-gr-report` follow-up. Side effect (intended): Compressor / Limiter / Gate GR meters are live too. |
| 2 (low) | Readout long, repeats every knob | "Cuts the highs above 6 kHz by up to 6.0 dB when they pass -30.0 dB"; Wideband "Turns the whole signal down by up to … when the highs above … pass …"; Listen text unchanged. |
| 3 (low) | "6 kHz" knob vs "6.0 kHz" readout | Readout uses the knobs' `formatParam` for Frequency, Range and Threshold. |
| 4 (low) | Listen unaligned, no caption | Listen sits in the Range column, centred, with caption **Detector** (same `ui-segmented-label` style as Mode) and tooltip "Hear only what the de-esser detects". Mode \| Listen \| Dry/wet on one row (measured tops equal, Listen left = Range left). |
| 5 (low) | Keyboard unverified | Harness Tab walk: Tab reaches Mode (focus ring), ArrowRight picks Wideband, Tab reaches Listen, Space turns it on, ring visible. **Found a real bug**: the window-level Space = play/stop shortcut cancelled Space on any focused button/switch in the editor, so Listen could not be toggled by keyboard. Fixed in `InsertEditor`: Space on a button / switch / tab inside the effect editor stays with that control; on a knob (role=slider) it still plays/stops. |

Touched modules: renderer `components/music/fx/FxVisual.tsx`, `fx/InsertEditor.tsx`, `components/music/InsertStrip.tsx`, `components/music/insertStrip.css`, `store/trackMeters.ts`; help `docs/help/music/strip-de-esser.md`, `effects.md`, `strip-mid-side.md`; check `planning/app/checks/strip-de-esser.mjs`; test `test/stripDeEsserEditor.test.tsx`.

Deviations from Owns (Codex decision, safest in-scope option): the task's Owns listed `src/shared/mixerView.ts` but not the files the wiring actually needed. Rows 1, 4 and 5 cannot be done without `InsertStrip.tsx`, `InsertEditor.tsx`, `insertStrip.css` and `store/trackMeters.ts`; `src/shared/mixerView.ts` was not needed and is untouched. `effects.md` / `strip-mid-side.md` had to change because their "no live GR yet" sentences became untrue. Checked `git diff develop...lane-b`: none of these files is in lane B's unmerged changes. `store/trackMeters.ts` also now tolerates a bridge that returns no unsubscribe function (jsdom test stubs).

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `node --import ./test/ts-hooks.mjs --test test/stripDeEsserEditor.test.tsx test/stripSlots.test.tsx test/stripKeySource.test.tsx test/convIrCommand.test.tsx`: `tests 18, pass 18, fail 0`. New tests: readout + same frequency text as knob; GR meter live with `grDb` (aria "Gain reduction 4.7 dB", value "-4.7 dB") and empty without; Detector caption + tooltip; Space stays on switch/segment, reaches window on a knob.
- Full `npm test`: `tests 5335, pass 5326, fail 1, skipped 8`. The one failure was mine: `test/uiSync.test.ts` "DAW-CARRY-5c wiring … audio:meters stays editor-only" pins the source line `off = onAudioMeters(ingest)` in store/trackMeters.ts, which my first stub-tolerance edit had replaced. Fixed by keeping that line and guarding the unsubscribe instead; re-run `test/uiSync.test.ts` + the four strip suites: `tests 26, pass 26, fail 0`; typecheck clean; `npm run build` ok (electron-vite, renderer built in 974 ms).
- `npm run docs:map:check`: reports docs/MAP.md stale, but docs/MAP.md was already modified in the worktree on entry (not by this task); left uncommitted per CURRENT-RULES (dirty-on-entry paths are not committed; MAP is generated and restored by the runner).
- Dirty on entry (not committed by this task): docs/MAP.md, planning/CODEX-LOG-C.md, planning/CODEX-TASK-C.md, planning/CURRENT-RULES.md, planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md, many planning/app/checks/*.mjs and planning/app/shots/*.png of other tasks (full list: `git status` at start).

## In-app checks (desktop mode, null clock real time, 48 kHz)
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/strip-de-esser.mjs <size>` after `npm run build`:
- 1366x768: passAll true (18 checks). GR while the s-bursts play: live, min -6.0 dB (range 6), 71 samples.
- 1440x900: passAll true (18 checks). GR min -6.0 dB, 72 samples. Listen in Range column (l 672 = 672), Mode/Listen/Dry-wet top 486.
- Export unchanged: 8 kHz s-bursts -10.01 -> -14.69 dBFS (-4.68 dB), 300 Hz voice -0.000 dB under and 0.000 dB between bursts.

Shots (all Read): planning/app/shots/strip-de-esser-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png, strip-de-esser-gr-{1366x768,1440x900}.png (meter live, non-zero), strip-de-esser-focus-{1366x768,1440x900}.png (Listen on, focus ring), comparison fx-dyn-time-compressor-mirage-1366x768.png. Help image refreshed from the Light 1366x768 shot.

## Fidelity table (target: Compressor editor + UIREVIEW rows)
| Element | Review | App now | Status |
|---|---|---|---|
| Live GR indicator | missing | shared GrMeter (GR label, bar, dB value) right of the readout, like the Compressor's beside its curve; "–" when no reading | fixed |
| Readout wording | long, repeats knobs | "Cuts the highs above 6 kHz by up to 6.0 dB when they pass -30.0 dB" | fixed |
| Frequency format | 6 kHz vs 6.0 kHz | "6 kHz" in both | fixed |
| Listen alignment / caption | floating, no caption | Range column, centred, "Detector" caption, tooltip | fixed |
| Keyboard / focus | unverified | Tab/Arrow/Space walk passes; focus ring visible (focus shot) | fixed (plus Space bug) |
| All 7 themes | readable | readable at both sizes; HC outlines; Light switch/knobs visible | ok |
| GR meter at rest | — | after Stop the meter returns to "–" (the service stops reporting the track); the GR shot was taken while decaying (-0.3 dB visible) | note, not a defect |

## Not done / follow-ups
- None required. Possible polish (not queued, review-loop cap): the GR bar is small (72 px) for the same reason as the Compressor's; a larger shared meter would be a design-system change.

## Commits
See CODEX-LOG line / Output in the task file.

## Re-promotion note (2026-11-20, claude-opus)
Task was re-promoted after completion. Fix 4ea24935f is on HEAD (`git merge-base --is-ancestor` ok); GrMeter/Detector present in FxVisual.tsx. Re-run `node --import ./test/ts-hooks.mjs --test test/stripDeEsserEditor.test.tsx`: `tests 6, pass 6, fail 0`. Review-loop cap: no new task. No code change. Result: done.
