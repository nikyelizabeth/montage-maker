# FIX-R12b-input-presets-review

Agent: Claude
Result: done
Release: 1.6.12 (Labs `labs.inputPresets` stays default off)

## Journey status
Music Studio recording journey unchanged: Labs off shows no Band setup button and the command is hidden in Ctrl K; Labs on opens the dialog and sets up tracks (harness PASS at 1440x900 and 1366x768).

## What changed (touched modules: music Band setup dialog, shared input presets, command registry)
- M1 Colour: swatch + name (Red, Orange, Yellow, Green, Teal, Blue, Purple, Pink; "Custom" for foreign hex) via `inputColorName`; column 9rem; no clipping.
- M2 Monitor: labels "Off" / "Software"; column 6rem; no clipped selects.
- M3 Pairing: row shows state ("Mono", "Stereo 1+2") plus action button ("Pair with next", "Split"); disabled last row has tooltip ("Last input: there is no next input to pair with"). Helpers `inputPairingLabels`, `inputPairBlockedReason`.
- M4 Registry: `music.bandSetup` ("Band setup…", Tools) in `src/shared/commands.ts` with new need `labs:input-presets` (hidden when `ctx.inputPresets` is not true; App sets it from the Labs flag). `RecordInputs` binds it only while Labs is on, an input is open and nothing records; unbound reason "Open an audio input and the Mixer first". Organisation tier `secondary`, access via registry. The Mixer button stays.
- M5 Heading: "Map up to 4 inputs on this audio input to named tracks." (`friendlyInterfaceLabel` hides raw ids such as `unknown`); long paragraph moved into an InfoTip ("About this setup") below the grid.
- L1: note "Set up 3 tracks (renamed or created)." (`bandSetupDoneNote`); help page names the Mixer **Tools: recorder, monitoring, ...** section, Ctrl K, and the new Pairing wording.
- Deferred (not in this task, as in the review): L3 Arm column "R ✓" kept as is; recorder strip `deviceInputs` read-at-mount issue (pre-existing).

## Files
src/shared/music/inputPresets.ts, src/shared/commands.ts, src/shared/commandOrganisation.ts, src/renderer/src/components/music/{MultiInputSetup,RecordInputs}.tsx, src/renderer/src/store/{inputPresets,commands}.ts, src/renderer/src/App.tsx (one ctx field), src/renderer/src/styles.css (`.multi-input-*` block), docs/help/music/input-presets.md, docs/spec/2026-11-03-ui-command-map.md (one row, required by `commands.test.ts`), tests: inputPresets, commands, studioNav, uiReachability (Labs-on music context), fixtures ui-feature-inventory.json + shortcut-snapshot.json (new command), docs/MAP.md.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/inputPresets.test.ts test/commands.test.ts test/studioNav.test.ts test/uiReachability.test.ts test/shortcutSnapshot.test.ts test/automation.test.ts`: all pass (the earlier failures were the new command missing from the command map, inventory and snapshot; fixed).
- Full `npm test`: tests 5299, pass 5291, fail 0, skipped 8. `npm run build`: ok.
- `npm run docs:map` regenerated (check was stale).

## In-app checks
`planning/hw.ps1 check planning/app/checks/uireview-r12b-input-presets.mjs`, 1440x900 and 1366x768: ALL PASS, `clipped: []`, focus lands on the preset name field, note "Set up 3 tracks (renamed or created)." Shots (planning/app/shots): `uireview-r12b-dialog-{mirage,light,hc}-{1440x900,1366x768}.png`, `uireview-r12b-created-mirage-*.png` (shows "Stereo 1+2 / Split").

## Difference table (self-check, shots Read: mirage/light/hc 1440x900, hc and created-mirage 1366x768)
| Element | Before | After | Status |
|---|---|---|---|
| Colour | raw hex, clipped | swatch + name, no clip | fixed |
| Monitor | "Monitor of|" | "Off", full text | fixed |
| Pairing | action only, no reason | state + action, last-row tooltip | fixed |
| Ctrl K | missing | "Band setup…" (Labs on, input open) | fixed |
| Heading | "on unknown", long paragraph | "this audio input", short line + i | fixed |
| Create note | "Created 3 tracks" | "Set up 3 tracks (renamed or created)." | fixed |
| Arm "R ✓" | cryptic | unchanged | deferred (queue-hold, review-loop cap) |
| "About this setup" row | n/a | sits tight under the grid border | minor polish, deferred |

Not shot: gray/pink/studio/hardware themes, 125/150/200% scales, real multi-input device.

## Manager: delete
None. (Note: `test/j2kProbe.scratch.test.ts` and `test/tmpMeasureFrameDrift.test.ts` are untracked scratch files from another session, not mine; left untouched.)

## Follow-ups
None queued. Arm column wording and spacing of the info row go to queue-hold polish.
