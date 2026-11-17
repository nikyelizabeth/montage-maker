# TL-keymap-ui — bounded patch plan (CP1 audit)

Date: 2026-11-17. Lane B. Depends: TL-keymap-files (done, `db89e4889`). Agent: cursor. Patent: checklist Scrubbing — safe form “Click-drag scrub, J/K/L” (not hover skimming).

## Verified already (do not redo)

| Symbol / behaviour | Where | Tests / evidence |
|---|---|---|
| Keymap persistence v1, clean/parse/hydrate | `src/shared/keymap.ts` | `keymap.test.ts` |
| Live store, editor UI, rebind refuse, pop-out effective map | `store/keymap.ts`, `ShortcutsDialog.tsx`, `useShortcuts.ts`, TL-keymap-core(-b) | `keymap.test.ts`, `shortcuts.test.ts`, harness `tl-keymap-core-b.mjs` |
| Hardened file preview/apply/undo/reset + five `KEYMAP_FILE_PRESETS` + settings accept | `src/shared/shortcuts.ts`, `settings.ts` | `shortcuts.test.ts`; report `TL-keymap-files.md` |
| Reverse preview + rate ladder | `preview/engine.ts` `playReverse` / `setRate` / `PLAY_RATES`; cmds `playback.reverse|slower|faster|normal|stop` | transport unit coverage; TransportBar |
| Dynamic trim J/K/L (trim mode only) | `store/trimMode.ts` `dynamicTrim` / `stopDynamic` | `trimMode.test.ts`, harness CE-trim-ui |
| Source monitor local j/k/l (not timeline shuttle) | `SourceMonitor.tsx` | separate surface |

## Missing vs TL-keymap-ui acceptance

1. **Dialog still on renderer `importKeymap`** — no preview conflicts before apply; no session Undo last import / Reset to Default; preset list is renderer `KEYMAP_PRESETS` (6 ids) and lacks **Page timeline** from `KEYMAP_FILE_PRESETS`.
2. **Presets not aligned with registry/file tables** — editor should prefer the five canonical file presets (neutral names); keep `pro-audio` / `session-loop` as additive extras (Overlap-ok; do not delete develop lines in shared).
3. **J/K/L shuttle absent** — no timeline/preview shuttle command; research matrix marks missing. Need J reverse, K stop, L forward, repeat accelerates, K-held+J/L frame-step, using existing `playReverse` / `play` / `pause` / `setRate` / `step` (no new engine).
4. **Help / TRACEABILITY** — still say dialog uses old import and shuttle missing; screenshot may need refresh after chrome (Undo/Reset import).

## Narrowed Owns (this activation)

Edit only:

- `src/renderer/src/components/ShortcutsDialog.tsx` — wire `previewKeymapFile` / session apply·undo·reset; preset Select from file presets (+ additive extras)
- `src/renderer/src/store/keymap.ts` — expose file presets + session helpers to the dialog; keep persistence path
- `src/renderer/src/store/shuttle.ts` (**new**) — pure-ish shuttle state (dir/rate/heldK) + apply helpers
- `src/renderer/src/components/PreviewPlayer.tsx` — register shuttle command handlers; K keyup clears heldK
- `src/shared/commands.ts` — add `playback.shuttleBack|Stop|Forward` (scope `video`); move `timeline.addKeyframe` default off bare `K` → `Mod+Alt+K` so stop owns K
- `test/shuttle.test.ts` (**new**) + extend `test/shortcuts.test.ts` / `test/keymap.test.ts` as needed
- `docs/spec/2026-11-17-keymap-ui-plan.md`, `docs/help/settings/keyboard-shortcuts.md`, `docs/roadmap/TL-TRACEABILITY-1.8.1.md`, help COVERAGE/offline if required
- `planning/app/checks/tl-keymap-ui.mjs` + shots; `planning/reports/TL-keymap-ui.md`; task/log metadata

Must-not-touch: `preview/engine.ts`, `useShortcuts.ts` (outside Owns — shuttle rides existing global dispatch + PreviewPlayer register), native/, runner, stable, queues (except task Status/STATE).

## Conflict / scope decisions (safest in-scope)

| Key | Decision |
|---|---|
| Shuttle scope | `video` (montage video / Combined video focus) so bare `L` does not collide with `music.loopToggle` (`scope: 'music'`). |
| Default `K` | Shuttle stop is non-local `scope: 'video'`. Remap `timeline.addKeyframe` default to `Mod+Alt+K` (music-production overlay already did this). |
| Trim mode | Existing local trim J/K/L stay; when trim is on those handlers keep ownership (no second shuttle run if they preventDefault). |
| Typing / lock | Existing `commandForKey` typing + unlocked gates; no shuttle while typing in inputs. |
| Pop-out | Undo/redo/lock already remapped (core-b). Shuttle stays main-window preview (engine registered on PreviewPlayer); no new pop-out chord required. |
| Patent | Build checklist-safe J/K/L only; never hover skimming. |

## Shuttle behaviour (CP2)

Rates: subset of `PLAY_RATES` used like trim — accelerate ladder `1 → 2 → 4` (and slower step when pressing the opposite key), via `engine.setRate` / `setDir` / `play` / `playReverse` / `pause`.

| Input | Effect |
|---|---|
| J | If K held → `step(-1)`; else reverse play at 1× or double reverse rate if already reverse. |
| L | If K held → `step(1)`; else forward play at 1× or double forward rate if already forward. |
| K | Pause (stop shuttle); do **not** seek-to-start (`playback.stop` keeps that). Track keyup to clear heldK. |
| Opposite J/L while moving | Slow toward 1× then flip direction (trimMode `dynamicTrim` pattern). |

## Fixture assertions (CP2 must make these pass)

1. `KEYMAP_PRESETS` / dialog options include all five `KEYMAP_FILE_PRESETS` ids (`default`, `video-nle`, `color-timeline`, `page-timeline`, `music-production`); Page timeline selectable.
2. Dialog import path: `previewKeymapFile` refuse on conflicts/oversized/prototype/path fields without mutating live map; apply only when `ok` and conflicts empty; Undo restores prior; Reset → Default empty overlay.
3. `playback.shuttleBack|Stop|Forward` exist in `COMMANDS` with shortcuts J/K/L, `scope: 'video'`; `findConflicts` / shortcut table conflict test still 0 for default map.
4. `timeline.addKeyframe` default shortcut is `Mod+Alt+K` (not bare K).
5. Unit shuttle: from stopped, L → dir+1 rate 1; L again → rate 2; K → paused; J → reverse; with heldK, J/L invoke step ±1 and do not change rate.
6. Typing context: `commandForKey(..., { typing: true })` does not return shuttle ids for j/k/l.
7. Music studio: `commandForKey` with `studio: 'music'` still resolves `music.loopToggle` on L, not shuttle forward.

## Harness (CP3)

`planning/app/checks/tl-keymap-ui.mjs`: open Shortcuts; assert Page timeline preset + import Undo/Reset controls; drive J/K/L on a short project and assert preview playing/dir/rate/step via `__mmPreview` (or equivalent); shots Mirage/Light/HC 1366×768; self-review vs help chrome.

## Out of scope

- Changing `preview/engine.ts` or adding native shuttle.
- Removing `pro-audio` / `session-loop` preset rows (additive keep).
- Hover scrub / magnetic timeline (patent-deferred).
- Rewriting SourceMonitor j/k/l (source surface stays local).
