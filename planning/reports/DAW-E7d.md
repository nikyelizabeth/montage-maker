# DAW-E7d report: automation modes, live gesture recording, plugin lanes

Agent: claude-opus
Result: done

## Journey status
Music Studio mixing journey: a creator can now set a strip's automation mode, record fader / pan / plugin dry-wet moves while the song plays (one Undo step per move), add a plugin dry/wet lane from the slot menu, and Mix as WAV renders exactly what the lanes say (Off strips render without their lanes). No previously passing journey stage regressed (full suite green apart from one load-timing native test, see Tests).

## What and why
- **cp1 mode state** (`src/renderer/src/store/automationControl.ts`): per-strip mode (off/read/write/touch/latch/trim), project VIEW state per saved project in local storage (hashed path, like track heights), memory for an unsaved one. No project format change, no G4 (manager decision). One `AutomationModeButton` (library `Menu`, `AutomationLane.tsx`) on every mixer track strip, the Master strip and the arrangement track header; all read/write the same store. Command `music.automationMode` (Ctrl K, cycles the selected track; registry, command map, organisation tier secondary, inventory + shortcut snapshot).
- **cp2 recording**: fader (incl. group gestures), Master fader, pan knob and plugin Dry/wet slider call `laneValue` / `laneRelease`. In write/touch/latch while playing the value goes to `AutomationRecorder` instead of the static setting; touch ends on release, write/latch on transport stop (`onMusicPlaying` added to `musicTransport.ts`); a finished gesture = one `recordCommand` batch through `musicCommand` (one undo step), creating the lane if needed. While overridden, the lane is left out of what the engine plays and its live value is used as the static setting (`engineSection` in `src/shared/music/automationControl.ts`, applied in MusicWorkspace sync, recording sync and Mix as WAV). Volume records a dB offset on the fader (the lane unit), so the fader's own level is not changed.
- **cp3 plugin lanes**: slot menu entries "Automate dry/wet" (instrument: "Automate level") create a `pluginMix` lane via `automationAddPoint` + `create`; `automateSlotEntries(..., params)` adds "Automate <parameter>" `pluginParam` entries when a parameter list is given. The Plugins dialog has no parameter list yet (DAW-E7c2 delivered the engine side only), so the UI shows dry/wet only (task's stated fallback).
- **cp4**: in-app check, 7-theme shots, help page, inventory, design decision.

## Commits
- 2bcd245e cp1-cp3 (code + unit test)
- (final commit) cp4: header placement fix, in-app check, help page + images, test expectation updates, FLAKY note, report

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/automationControl.test.ts ...automationRecord ...automationSnapshot ...commands ...uiReachability`: 42 tests, 41 pass then 42/42 after `npm run ui:inventory`.
- `test/automationControl.test.ts` 4/4: cp1 one state + snapshot `modeOf` follows; cp2 touch/latch/write = 3 undo steps (labels "Record volume automation (touch|latch|write)"), overridden while touched, engine plays the live value, undo x3 restores the lane; new-lane gesture; cp3 both lanes created, no duplicate.
- Full suite (first run): 3 expectation failures from the new command/menu entry (pluginSlotActions slot menu labels, studioNav working-DAW-command list, shortcut-snapshot fixture) + `uiReachability` fixed by regenerating the inventory; all updated deliberately.
- Full suite after the fixes, dot reporter: exit 0, no failed tests.
- Full suite again (TAP to temp): `# tests 4142 # pass 4138 # fail 1 # skipped 3`. The failure: `test/rtEngine.test.ts` "FAIL: audio kept running during the flood (rt_test.cpp:283)", slowest callback 1954 us under the 8-way parallel run; native code untouched. Alone right after: `✔ native real-time core: all headless tests pass (22916ms)`, 1/1. Recorded in docs/FLAKY.md (not quarantined).
- `npm run typecheck`: ok. `npm run build`: ok. `npm run lint:boundaries`: no new violations (pre-existing warnings only). `npm run docs:map`: regenerated.

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e7d-automation.mjs`: **19/19 passed** (final run). Key lines:
- `PASS mixer strip menu -> Touch; the track header shows Touch` / `PASS track header menu -> Read; the mixer strip shows Read`
- `PASS slot menu: Automate dry/wet`, `PASS dry/wet lane shown under the track`
- `PASS ramp drawn: two points, 1 -> about 0` (points pos 0 v 1, pos 5280 ticks v 0)
- `PASS Read render = snapshotValueAt ramp per sample (24-bit, <= 3 LSB) {"n":288000,"bad":0,"maxErrLsb":0.727,"pts":[0,1,0,264000,0,0]}` (Mix as WAV through the real dialog; Off render gives w = 0.5 d)
- `PASS the ramp is audible: wet at the start, dry after it (twice the level) {"start":1.009,"after":2}`
- `PASS mode menu lists the six modes, Touch checked`

Screens (1366x768, all Read): planning/app/shots/daw-e7d-automation-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e7d-automation-menu-mirage-1366x768.png. Help images: docs/help/music/images/automation-modes.png, automation-mode-menu.png.

## Board comparison (MixerV1.png read; MixerV2 / MainV3 have no automation control either)
| element | board | app | status |
|---|---|---|---|
| Strip automation mode | not on the board (predates the feature) | compact "Read/Touch/…" menu button between dB and M/S; Master too | added, Flexible placement (DESIGN-DECISIONS 2026-11-12) |
| Track header mode | not on the board | name row, fixed 48 px, name ellipsizes | fixed during cp4: first placement pushed the height button to a clipped 3rd line, second squeezed the name to "A…"; final keeps M/S/R/dB/height on row 2 |
| Record modes | n/a | Touch/Latch/Write: accent border + selected fill; Off muted; word always shown (not colour alone) | ok in all 7 themes |
| Mode menu checked state | n/a | `aria-checked` set; the library MenuList draws no check mark | low, left to UIREVIEW (library-wide) |

## Codex decisions
- Live audible feedback during a gesture rides on the existing debounced section sync (~0.2 s after the movement pauses) instead of a new live-parameter IPC (no new main/IPC surface in a UI task); stated in the help page.
- Off mode also applies to Mix as WAV (renderer sends the filtered section), so playback and export agree.
- Trim records nothing (manager decision); the fader in Trim moves the static level, which offsets a volume lane; pan / dry-wet lanes are not offset by Trim yet (help says only the volume case).
- The Dry/wet slider does not move visually while recording (keeps the slot setting); stated in help.
- Locked strips: fader and pan never record (lock does not cover plugins, unchanged).
- Mode button hidden in compact track height and in the Music Video linked header (mixer drawer + Ctrl K still reach it).

## Deviations from Owns (small, necessary)
`MusicWorkspace.tsx` (1 line: sync the engine section), `RenderMixDialog.tsx` (render the engine section), `PluginSlotSettings.tsx` / `PluginSlotsDialog.tsx` (slot menu entries, dry/wet recording), `src/shared/commandOrganisation.ts` + `docs/spec/2026-11-03-ui-command-map.md` + `test/fixtures/{ui-feature-inventory,shortcut-snapshot}.json` (required by the registry tests), `test/pluginSlotActions.test.ts` + `test/studioNav.test.ts` (expected lists), `docs/help/README.md`, `docs/help/music/view-modes.md` (link), `docs/FLAKY.md`, `planning/design/DESIGN-DECISIONS.md`.

## Follow-ups / not done
- Parameter list in the Plugins dialog (host must report names + ParamIDs) so "Automate <parameter>" entries appear; the pure entry builder is ready and tested.
- Low: mode menu shows no check glyph (library MenuList); UIREVIEW 3570c1 already queued by the manager.
- HANDOFF/CHECKLIST: no DAW-E7 rows exist; not changed (as for E7b/E7c).

## Re-promotion 2026-11-20 (claude-opus)
Agent: claude-opus. Result: done. The runner promoted DAW-E7d again; every checkpoint was already committed
(cp1-cp3 2bcd245e6, cp4 + report 67110c376), UIREVIEW 3570c1 ran (44aa72516, FAIL) and its fix 3570c1a closed it
(51aac1af1, Result: done; review-loop cap reached). Nothing redone, no code changed. Re-run:
`node --import ./test/ts-hooks.mjs --test test/automationControl.test.ts test/automationRecord.test.ts
test/automationSnapshot.test.ts test/automationPlugin.test.ts test/automationModes.test.ts` -> tests 24, pass 24, fail 0
(incl. "cp1: the mixer strip and the track header read one mode; ...", "cp2: touch, latch and write fader gestures are one
undo step each; ...", "cp3: the slot menu entries create a dry/wet lane and a parameter lane ...").
No follow-up queue file needed.
