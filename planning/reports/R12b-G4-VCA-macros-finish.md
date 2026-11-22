# R12b-G4-VCA-macros-finish: VCA level lane, macro ranges, VCA polish (1.6.12)
Agent: claude-opus
Result: done

## Journey status
Music Studio mixing: a user can now automate a VCA's level from its strip menu, see and edit that lane in the arrangement, and the exported mix follows it on every member (harness: Left at 1 s = −12.26 dB, half way to the −24.53 dB point; after the point exactly −24.53 dB; Right unchanged). Macro targets can be edited (Level/Pan, value at 0 % and 100 %); the macro then sweeps the new range (harness: Right −12 dB at 0 %, export 12.00 dB lower). Member strips show what their VCAs add. No regression in the existing VCA journey (mixer-vca.mjs passAll on rerun; see below).

## What / why
- **cp1 VCA level lane.** VCA strip **⋯ › Automate VCA level** calls the existing `addAutomationLane({ target: <vca id>, prop: 'volume' })` (one `automationAddPoint` + `create`, 0 dB at the playhead, one undo step). The entry then reads **Level lane shown** (disabled). New `components/music/AutomationVcaLanes.tsx` draws VCA volume lanes as rows after the tracks in the arrangement, reusing `AutomationLane` (double-click, drag, easing, Delete, copy/paste; one undo step per edit). Engine side unchanged: `applyVcas` already sums the VCA lane into members at playbackSync and render.
- **cp2 macro range editor.** `editMacroTargetCommand(section, macroId, index, { kind?, min?, max? })` in `shared/music/macros.ts`: one `setMacros` (label "Change macro range" / "Change macro target"), values clamped to the kind's range, min may exceed max (turns the value down), a track target switches Level⇄Pan only (new kind starts from its default range: pan −1..1, level −24..0), a VCA target stays a VCA level; NaN keeps the stored value. UI: macro strip **⋯ Macro settings** with per-target owner name, shared `Select` (Sets: Level/Pan) and two `TextField type=number` fields that commit on Enter/blur (Esc restores) so typing "-" never writes a half value.
- **Macro start value (bug found while writing help).** `music.addMacro` built targets at the current levels (= the 100 % end) but stored `value: 0`, so the slider showed 0 % and the first nudge dropped the strips by up to 24 dB. `addMacroCommand` takes an optional `value`; the Mixer passes 1. Help already said "starts at 100 %".
- **cp3 polish.** VCA dB readout `white-space: nowrap` + font-xs in every strip width; HC (`:root[data-contrast='high']`) gives the ⋯ summary of VCA and macro strips a 1px solid edge; member strips get a `VCA −3 dB` chip (`VcaMemberChip`, absolute over the top of the fader row so strip rows stay aligned and it stays in view when a short docked board cuts the strip foot), title/aria name the VCAs and any VCA mute/solo.
- Help: `docs/help/music/mixer-vca.md` (Automate VCA level row, lane section + chip, "Change what a macro does", limits updated) + 2 new images from real harness shots; offline help regenerated.

Touched modules: renderer music mixer (`mixerVca.tsx`, `Mixer.tsx`, `mixer.css`), renderer music automation (`AutomationVcaLanes.tsx` new), `Arrangement.tsx` (one import + one 4-line insert after the track rows; outside Owns, see Deviations), shared music macros (`macros.ts`). No change to `src/shared/automation/**`, IPC, engine or project format (the lane and macro fields already existed and validate as before). Patent: none known.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/vcaLaneMacroRange.test.ts test/vca.test.ts test/vcaMacros.test.ts`: **tests 18, pass 18, fail 0**. New file `test/vcaLaneMacroRange.test.ts` (3 tests): lane through the menu's path (`staticValue` 0, `newLaneCommand`, duplicate refused, double-click point, snapshot: member follows, non-member untouched, VCA lane never reaches the engine, fader unchanged); macro starts at 100 %; range edits (one command, label, clamp, inverted range, Level→Pan default, refused switches, NaN).
- `npm run typecheck`: clean.
- Full `npm test` (exit 0): **tests 5418, pass 5410, fail 0, cancelled 0, skipped 8**. `npm run build`: ok. `npm run docs:map`: regenerated (2342 files).
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts". `npm run help:offline:gen`: 111 pages.

## In-app checks
New `planning/app/checks/mixer-vca-finish.mjs`: **passAll at 1366x768 and 1440x900** (17 checks each): chip "VCA −3 dB" on Left only and inside the board; VCA dB one line, not clipped; Automate → "Level lane shown"; lane row appears; double-click adds a lower point (saved −24.53 dB at 1920 ticks); faders unchanged; export Left follows the lane (after −24.526 vs point −24.526; mid −12.26), Right Δ 0.00; macro range typed −12 + Enter saved −12..0 Level; macro to 0 % → Right fader −12; export Right −12.00 dB; HC ⋯ edge "solid 1px".
Regression `mixer-vca.mjs 1366x768`: first run 1 theme timing miss (light: menu panel not yet open for the shot, so the panel probe was null); rerun **passAll** with all 7 themes open/opaque/bordered. Recorded as a harness timing flake (menu open poll), not a product change.

Shots (7 themes × 2 sizes each): `planning/app/shots/mixer-vca-{chip,lane,macro}-<theme>-<size>.png`. Read: chip mirage/hc/light 1366, lane mirage 1366 + hc/light 1440, macro mirage 1366 + pink/light 1440. In lane shots the finished-export Activity card is hidden for the shot only (it has no close control; unrelated to this task) and the arrangement is scrolled to the start.

### Self-check (no board for these controls; MixerV2.png has no VCA/macro)
| element | expected | app | status |
|---|---|---|---|
| VCA dB readout | one line in narrow strip | "-3.0 dB" one line, docked + Mix page, 1366/1440 | fixed |
| ⋯ in high contrast | visible edge like other strip buttons | 1px solid text-colour edge on VCA and macro ⋯ | fixed |
| member chip | small "VCA ±x dB" on members | "VCA −3 dB" above the fader on Left only, all themes | fixed |
| chip in narrow docked strip | inside the strip | spans the full 58px strip width and covers the top of the meter (hc 1440) | low, polish backlog |
| VCA lane row | arrangement row like a track lane | "VCA 1 level · 2" row after the tracks, VCA/accent colour, points + line | fixed |
| macro settings panel | opaque panel with per-target fields | owner name, Sets, At 0 %/At 100 % fields, opaque in all themes | fixed |
| macro strip "0%" readout | - | readout box looks cramped next to the slider (pre-existing) | low, not in scope |

## Deviations / decisions
- **Owns:** `Arrangement.tsx` is outside `Owns` (task allows `Automation*` and `mixer*`): the VCA lane needs a place in the arrangement. Kept to an import + one conditional render of the new `AutomationVcaLanes` after the track rows (Overlap-ok: yes). Clip vertical drag mapping (`visualLanes`) is unaffected because the rows come after every track.
- "Automate VCA level" is a strip-menu action like the plugin slot "Automate …" entries (no new registry command), so the automation API surface is unchanged (`music.addVca`/`addMacro` stay HELD).
- Macro start value fix (see above) is a one-line behaviour change inside the task's macro scope; the default of `addMacroCommand` stays 0 for other callers.
- No UIREVIEW queued: the review-loop cap for this UI task family was reached in UIREVIEW-R12b-G4-VCA-macros-fix; the two low items go to the polish backlog note above.
- HANDOFF/CHECKLIST not changed (1.6.12 roadmap task, not a Phase D stage).

## Not done / follow-ups
- Adding targets to an existing macro (help "Limits" says so). Not queued: not in this task's checkpoints.
- Low polish: chip width in the narrow docked strip; macro "0%" readout box.

## Manager: delete
none

## Re-promotion note (2026-11-21, Agent: claude-opus)
The runner promoted this task again after it was done. Checked: `git merge-base --is-ancestor 783f1a9db HEAD` gives exit 0, and re-running `test/vcaLaneMacroRange.test.ts test/vca.test.ts test/vcaMacros.test.ts` on HEAD 174cd690e gives tests 18, pass 18, fail 0. No code change and no new queue file. Result: done.
