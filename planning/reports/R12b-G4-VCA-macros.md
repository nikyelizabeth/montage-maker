# R12b-G4-VCA-macros: VCA groups, macros, Spill and fold (1.6.12)
Agent: claude-opus
Result: done (follow-ups queued: 3712c1 UI review, 3712ca VCA lane UI + macro ranges + polish)

## Journey status
Music Studio mixing: a user can now group strips under a VCA, ride their level together (relative, no summing), mute/solo them, nest VCAs, spill a VCA, fold its level into the faders, add a macro that fades several strips, and export: the exported mix matches what the VCA does (harness null-check). No regression in existing mixer journeys (full npm test 0 fail).

## What / why
- **cp1 (4cc4304ea) VCA model + automation without summing.** `src/shared/music/vcaModel.ts` holds the stored shape and `vcaListProblem`: ids, no collision with track ids, parents exist, no loops, nesting <= 4, and the gain/mute/solo attributes. `src/shared/music/vca.ts` resolves the effect on each track: fader + VCA dB, mute/solo OR'd in, each VCA counted once per track through nesting. `applyVcas` folds VCAs into their member tracks for the engine. It drops the `vcas` key and is idempotent. VCA volume lanes are summed into each member's lane with `sumVolumeLanes`, which is exact at every sample against `snapshotValueAt`; this needed `compileCurve` exported. Command builders: add, set, remove, assign and fold-to-faders, one undo step each. `setVcas` is a new model op. Automation lanes may target a VCA id, for volume only (automationOps). Main folds VCAs at `playbackSync` (before the solo plan and the fader fast path) and at `audio:render:start` (mix, stems, variants, instrument score). Decision: bounce and freeze stay pre-VCA, as they are pre-fader.
- **cp2 (08519b080) macros.** `macroModel.ts` + `macros.ts`: a 0..1 control with fader-dB, pan and VCA-level targets. A move is ONE batch with the macro value and every target. Deleted targets are skipped. A locked target refuses the whole move. A fixture covers nested VCAs, the mute attribute off, a parent mute reaching grandchildren, and save/load round trip.
- **cp3a (4705dc97a) UI.** `components/music/mixerVca.tsx` adds the VCA strip and the macro strip. In the Mixer: Spill (banner, Show all, Esc), and Add VCA / Add macro, which are registry commands `music.addVca` / `music.addMacro` (Ctrl K). Both are HELD from the automation API (`commandMeta HELD_ID`), so the reviewed exposed set is unchanged.
- **cp3b (this commit).** Docked layout fix, shared `Button` for the new controls (qaUi raw-control ratchet), help page `docs/help/music/mixer-vca.md` (+ README, COVERAGE), and harness `planning/app/checks/mixer-vca.mjs`.

"Flip" in the task: implemented as **Fold to faders** (write the VCA level into the member faders, VCA to 0 dB, mix unchanged). It is a neutral name; no competitor term or visual copy is used. Patent: none known (VCA groups and macros are standard console features; nothing from PATENT-CHECKLIST applies).

## Tests (real output)
- `test/vca.test.ts` 11/11, `test/vcaMacros.test.ts` 4/4, plus the neighbour suites: automationOps, automationSnapshot, musicModelComplexityHelpers and spaceSave 19/19.
- Registry: shortcutSnapshot, uiReachability, studioNav and commands 49/49. Automation allow-list 3/3.
- Full suite (`node --test` with the npm test globs, concurrency 8): **tests 5374, pass 5366, fail 0, skipped 8**.
  - An earlier full run had 3 failures:
    - qaUi raw controls: Mixer.tsx 31 > 28. Fixed with the shared Button.
    - rtEngine (native rt exit null under load) and timelineVisual (worst frame 16.93 ms > 16). Both passed when rerun alone (21/21), so they are load flakes, not caused by this change.
- `npm run typecheck` clean. `npm run build` ok. `npm run lint:boundaries`: no new cycle (an early model<->vca cycle was removed by the vcaModel split).
- test:native was not run: native/ is untouched (the VCA is folded in TS before the graph; the engine gets ordinary gains and lanes).

## In-app checks
`planning/app/checks/mixer-vca.mjs` gave **passAll at 1366x768 and 1440x900**. Checks covered:
- Add VCA, and adding a member from the menu.
- Pulling the VCA fader to -13.9 dB leaves the saved faders unchanged.
- Export: Left -13.90 dB (-15.05 to -28.95 dBFS); Right 0.00 dB, because nothing is summed.
- One Ctrl Z undoes the whole drag.
- Spill shows only Left, and Esc shows all.
- Fold to faders: Left fader = -13.9 and the VCA is at 0. The export after the fold is identical.

Shots: `planning/app/shots/mixer-vca-{strip,menu}-<theme>-<size>.png` (7 themes x 2 sizes) and `mixer-vca-spill-mirage-<size>.png`.

### Self-check against the board (MixerV2.png / docked mixer)
| element | board | app | status |
|---|---|---|---|
| VCA strip | not on the board (new control) | dashed control strip after the tracks, same name band, fader, M/S as track strips | fixed (reuses strip parts) |
| name + kind | - | "VCA 1" + "VCA" label (and "VCA > parent") | fixed: the name was first clipped inside the 4 px colour band; moved out |
| bottom controls (docked, Activity open) | - | clipped like the track strips when the Activity panel squeezes the dock | same as track strips; menu shots taken with the panel open |
| dB readout | - | "-13.9 dB" wraps to 2 lines in the narrow strip (hc 1440) | MISSING (low): follow-up 3712ca |
| settings button in HC | - | "⋯" has no visible border | MISSING (low): follow-up 3712ca |
| open VCA menu panel in shots | - | the portaled panel did not show in the screenshot (openMenu returned the panel present) | unverified visually: 3712c1 review |

## Deviations / decisions
- **Owns:** the integration needed small edits outside the task's Owns (Overlap-ok: yes):
  - model.ts: setVcas/setMacros ops.
  - musicModelComplexityHelpers, automationOps (VCA lane target) and automationSnapshot (export compileCurve).
  - main/audioPlaybackIpc (fold VCAs at playback/render).
  - commands.ts, commandOrganisation, fixtures, the command map doc and automation/commandMeta (HELD).
  - Each edit is minimal and has a stated reason above.
- **Automation API (sensitive path):** music.addVca / music.addMacro were added to HELD_ID (not exposed). The exposed set is unchanged. They need the SECREVIEW before exposing.
- HANDOFF/CHECKLIST not changed: this is a 1.6.12 roadmap task, not a Phase D checklist stage.

## Not done / follow-ups (queued)
- 3712c1-UIREVIEW-R12b-G4-VCA-macros (UI review).
- 3712ca-R12b-G4-VCA-macros-finish:
  - UI to draw a VCA volume lane in the arrangement. The engine and model support it; there is no UI entry yet.
  - Macro target range editor.
  - The dB readout wrap and the HC ⋯ border.
  - Show the VCA effect on member strips (e.g. a small "VCA -3 dB" chip).

## Manager: delete
none
