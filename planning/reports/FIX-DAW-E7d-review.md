# FIX-DAW-E7d-review: unapplied lane notice in view, menu check mark, lane lows

Agent: claude-opus
Result: done
Journey status: Music Studio automation (modes, recording, plugin lanes) — no regression; the unapplied-lane state is now visible without scrolling.

## What / why
Fixes UIREVIEW-DAW-E7d (planning/reports/UIREVIEW-DAW-E7d.md): HIGH notice off screen, MEDIUM mode menu without current state, lows 3-7.

Touched modules: shared UI library `MenuList` (src/renderer/src/ui/Controls.tsx + ui.css), music arrangement automation lane rows (Arrangement.tsx, AutomationLane.tsx, DAW-E7d block of styles.css), store/automationControl.ts (`hasAutomationLane`, server snapshot for `useAutomationMode`), PluginSlotSettings.tsx (`automateMenuEntries` checked flag — deviation: file not in Owns, needed for low 6), help page, review check script.

1. **HIGH fixed — notice visible.** The notice moved from `right: 8` of the timeline-wide lane into the sticky lane header: `AutomationLaneNotice` = "⚠ Not played", role=note, full notice as `title` + `aria-label`. The unapplied lane line is grey (`--muted`) and dashed, its points dimmed. Transient lane notes ("Copied 2 points") also used `right: 8`; they now pin just right of the sticky header (`position: sticky`).
2. **MEDIUM fixed — menu state (library).** `MenuList`: checkable items reserve a check column; `aria-checked="true"` draws ✓ (CSS `::before`, shape not colour) and a heavier label. `menuStartIndex`: a pure choice menu (every item checkable, exactly one checked) opens on the checked item; action menus and multi-toggle menus still open on the first enabled item (Codex decision: the slot menu now has one checkable entry and must not open on it).
3. low 3 done: lane line in the track colour (`--auto-line`, from `t.color` / track slot var).
4. low 4 done: lane header is an indented sub-row with a track-colour edge.
5. low 5 done: a strip in Off draws its lanes grey (`data-strip-off`, lane reads `useAutomationMode(curve.target)`).
6. low 6 done: slot menu "Automate dry/wet / level / <param>" are checkable, checked once the lane exists.
7. low 7 decided, no change: Ctrl K group stays "Edit" — every music track command (mute, solo, arm, insert plugin, relink…) is in Edit; there is no mixer/track group. No fixture changes.
No queue-hold file needed (all lows handled).

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no errors).
- Touched tests: `node --import ./test/ts-hooks.mjs --test test/automationPlugin.test.ts test/automationControl.test.ts test/automationRecord.test.ts test/automationSnapshot.test.ts test/automationModes.test.ts test/pluginSlotPanels.test.tsx test/pluginSlotActions.test.ts test/uiLibrary.test.ts test/a11ySharedControls.test.tsx` -> first run 57/58 (automationPlugin: `Missing getServerSnapshot` from the new hook in a server render), fixed by giving `useAutomationMode` a server snapshot; then automationPlugin + automationControl 7/7, uiLibrary + a11ySharedControls 23/23.
- New assertions: `menuStartIndex` cases + check-glyph CSS rule (uiLibrary), `AutomationLaneNotice` role/label (automationPlugin), `hasAutomationLane` before/after (automationControl).
- Full `npm test`: `ℹ tests 4171 / ℹ pass 4168 / ℹ fail 0 / ℹ skipped 3`.
- `npm run build`: ok (electron-vite, renderer built in 820 ms).
- `npm run docs:map`: `Generated docs/MAP.md (1836 inventoried files).`

## In-app checks
`planning/app/checks/uireview-daw-e7d.mjs` extended (strict checks, `--prefix=fix-daw-e7d`, 7-theme Touch loop). Runs via `planning/hw.ps1 check`:
- 1366x768: `uireview-daw-e7d 1366x768: 27/27 passed`
- 150 %: `uireview-daw-e7d 1366x768-150: 27/27 passed`
Key lines:
```
PASS lane notice shown inside the window after the plugin is gone {"box":{"x":14,"right":85,"y":361},"vw":1366,"laneW":176,"visibleAtPoint":true,...,"t":"⚠ Not played",...}
PASS unapplied lane line is muted + dashed
PASS Enter opens the mode menu; focus lands on the current mode (Read, checked) {"tag":"BUTTON","text":"Read","role":"menuitemcheckbox","checked":"true",...}
PASS mode menu draws a check mark on the current mode [{"t":"Read","before":"\"✓\"",...}]
PASS slot menu after the lane exists: Automate dry/wet is checked
PASS lane line drawn in the track colour (not the accent) "rgb(0, 114, 178)"
PASS strip Off: its lane is drawn muted {"off":"rgb(156, 162, 178)","read":"rgb(0, 114, 178)"}
PASS axe: mixer, automation mode buttons (no serious/critical) []
PASS axe: mixer, all serious/critical (recorded; pre-existing ids) ["label-content-name-mismatch:5","listitem:1"]
PASS axe: arrangement (no serious/critical) []
```
axe: no new serious/critical (mixer ids unchanged from the review, pre-existing, out of scope per manager decision).

Shots (planning/app/shots/, `fix-daw-e7d-<name>-1366x768[-150].png`): `touch-{mirage,studio,hardware,light,gray,pink,hc}`, `focus-menu`, `notice`, `slot-menu`, `slot-menu-checked`, `off`, `write`, `focus-button`, `ctrlk`, `compact`. Read by me: notice, focus-menu, touch-light, touch-hc, and the board MainV3.png (MixerV2 was Read by the review; the mixer strip itself is unchanged here).

Help: docs/help/music/automation.md updated (check mark + opening on the current mode, track-colour / grey lines, "⚠ Not played" header note, checked slot entry); images refreshed with `npm run help:shot` (automation-modes.png, automation-mode-menu.png, new automation-not-played.png).

## Difference table (board / review vs app after fix)
| element | board / review | app | status |
|---|---|---|---|
| Unapplied lane notice | visible "with its notice" | "⚠ Not played" in the sticky header at x=14..85, tooltip = full notice; line grey dashed | fixed |
| Mode menu current state | checked state visible, not colour only | ✓ + heavier label on the current mode; opens with focus on it | fixed |
| Lane line colour | MainV3: track colour (amber Vox) | track colour (Audio 1 blue rgb(0,114,178)) | fixed |
| Lane header | MainV3: indented sub-row under its track, kind word "automation" | indented, track-colour edge; no kind word | fixed (kind word omitted: 176 px header, label ellipsizes; tooltip says "automation") |
| Off strip lanes | review U3: drawn as if playing | grey line, dimmed points | fixed |
| Slot menu "Automate dry/wet" after lane exists | review U4: silent no-op | checked entry; re-pick keeps one lane | fixed |
| Ctrl K group | review U5: "Edit" | "Edit" kept (consistent with all music track commands) | no change, reason above |
| HC theme lane line | readable | blue track colour on black, visible; diamonds pink | ok |

## Commits
See CODEX-LOG line / task Output.

## Deviations
- `src/renderer/src/components/music/PluginSlotSettings.tsx` and `test/uiLibrary.test.ts` edited though not in Owns (needed for low 6 and the library menu test).
- The review's check script was extended in place (default prefix unchanged, so the review's own shots are not overwritten).
- Pre-existing dirty files left uncommitted: planning/design/UX-ORGANISATION-MAP.md, planning/reports/fidelity/music-arrange-*.png, test/j2kProbe.scratch.test.ts, planning queue/shots changes from other sessions.

## Follow-ups
- Manager: SIGNOFF from the fix-daw-e7d shots (review-loop cap: no new UIREVIEW).
