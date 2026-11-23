# MIX-v3-names-fader-trim — report

Agent: claude-opus (Claude)
Result: done (harness paused: no app screenshots; see "Harness" below)

## Journey status
Music Mix view (creator mixes on the console): no journey stage regressed; strips gain readable names, a track number, a visible
trim/polarity row and a single-undo fader reset. No audio behaviour changed (all edits use existing `setTrack` fields).

## What / why
Top-30 items 1, 15, 26, 27 of the approved Mixer V3.2 boards (MixerV3.png, -light, -compact).

| # | Item | Built |
|---|------|-------|
| 1 | Readable names + track numbers | `StripMeta` row above the name: track # (position in the song), icon, type tag (G group, R return, M MIDI/instrument, D drum), ❄ when frozen, pin mark. Name clamps to two lines (CSS line-clamp) instead of the 14-character `K…` cut; linked outputs keep `…Out n`. The name block reserves two lines so faders line up. |
| 15 | Fader numeric / double-click reset / fine | Numeric value chip (existing ValueEntry, click to type) kept; double-click now ends its own gesture so the reset commits at once (one undo step) — before, it waited for the next pointer-up. A mouse press on the thumb no longer jumps, so a double-click on the thumb is exactly one undo step. Selected strip shows a "fine" tag beside its dB (board); fine = Ctrl/Cmd drag/wheel/arrows. |
| 26 | Input trim visible | Audio strips: "Trim ±x.x dB" value chip on the strip face (click to type -24..+24; one `setTrack inputTrimDb`, one undo). Drag knob stays in the strip menu. |
| 27 | Polarity visible | Ø toggle on the strip face for audio/group/return strips (moved out of the strip menu's routing block: one control per command). |
| — | Freeze chip | Frozen strips keep the "Frozen" chip + Unfreeze; the head adds a ❄ mark. |

Registry (held, no shortcut, not in exposed-commands.json): `music.mixerResetFaders` (Reset selected faders to 0 dB),
`music.mixerInvertPolarity` (Invert polarity of selected strips). Pure builders in `music/mixerStripCommands.ts`: one
`setTrack` or one batch (one undo step), locked strips and strips without the field skipped, null when nothing changes.

## Touched modules
- src/renderer/src/components/music/Mixer.tsx (StripMeta, StripName, StripInputRow, TrackStrip, RoutingControls, command handlers)
- src/renderer/src/components/music/Strip.tsx (Slider double-click + thumb grab, `onThumb`)
- src/renderer/src/components/music/mixerStripCommands.ts (new, pure)
- src/renderer/src/components/music/mixer.css (head, input row, fine tag)
- src/shared/commands.ts (2 new held commands)
- src/shared/automation/commandMeta.ts — **deviation (outside Owns)**: the two ids added to the `HELD_ID` regex; this is the
  registry's documented hold mechanism and the AGENT-PROMPT rule "new commands stay held unless reviewed" (without it the
  automation allow-list test fails because Edit-category commands are exposed by default).
- test/mixerV3Strip.test.tsx (new), test/studioNav.test.ts (allow-list of working DAW ids), test/fixtures/shortcut-snapshot.json
  (2 added rows, no key changes), test/fixtures/ui-feature-inventory.json + planning/reports/UI-FEATURE-INVENTORY.md (`npm run ui:inventory`)
- docs/spec/2026-11-03-ui-command-map.md (command map row, required by test/commands.test.ts), docs/MAP.md (regenerated)
- planning/design/DESIGN-DECISIONS.md (entry)

## Tests (real output)
- `npm run typecheck`: clean (no output after `tsc --noEmit`).
- `test/mixerV3Strip.test.tsx` + shortStripName + pdcDisplay: 14/14 pass.
- Related mixer tests (mixerFaderLayout, parityDawTrackPunch, gainReductionMeter, menuDismiss): 23/23 pass.
- AGENT-PROMPT UI gate set (qaUi, shortcutSnapshot, automation*, uiSecurity*) + studioNav + mixerV3Strip: 131 pass, 0 fail.
- Full suite (run as three globs because the dot reporter output of `npm test` was too long to read here: `test/[a-f]*`, `test/[g-o]*`,
  `test/[p-z]*` + `test/[A-Z0-9]*` + `test/ui/*`): first pass found 3 failures, all from the new command ids —
  `commands.test.ts` "the command map document lists every command id" (music.mixerResetFaders missing), `uiReachability.test.ts`
  "inventory: no registered command is missing from the fixture", `studioNav.test.ts` "no DAW command is registered before it works".
  Fixed (command map row, ui:inventory, studioNav list); the failing files re-run green (`uiReachability`, `commands`, `mixerV3Strip`: all pass);
  g-o glob: all pass.
- `npm run build`: built (main, preload, renderer).

## Harness
planning/NO-APP-HARNESS exists: app not started, no harness shots (AGENT-PROMPT rule 10). Checkpoints 1 and 3 "shots" are replaced by
the jsdom render test (meta row, numbers, names, input row, Ø placement, frozen chip). The UIREVIEW (2160a01a, in hold) judges from code/tests.

## Fidelity vs MixerV3.png (from code; no app shot)
| Element | Board | App | Status |
|---|---|---|---|
| Head meta row | ⠿ # icon-square type-letter pin | # icon type-letter ❄ pin | fixed; drag handle omitted (strip drag-reorder not built — honest UI) |
| Name | bold, centred, whole ("Vox double") | bold, centred, 2-line clamp, whole up to 40 chars | fixed |
| Note line under name ("Lead verse") | shown | not in this slice (item 8) | MISSING — later slice MIX-v3.1-nav-pin |
| Fader value | "-4.4 dB fine" on selected | value chip + "fine" tag on selected | fixed |
| Status "Fine: Alt-drag" | Alt | Ctrl/Cmd (Alt = apply to selection) | deviation recorded in DESIGN-DECISIONS |
| Trim / Ø on strip | inspector / advanced | strip face row | fixed (task asks for visible) |
| Freeze | chip on strip | chip + ❄ in head | fixed |

## Codex decisions
- Track # = position in the song's track list (stable, matches the board's 1..14), not the audio-only ordinal used for inputs.
- Unfinished items (drag handle, note line) are not drawn rather than drawn disabled.

## Follow-ups
None new: UIREVIEW 2160a01a-UIREVIEW-MIX-v3-names-fader-trim is already queued in hold by the manager.

## Not committed (pre-existing dirt, not this task)
src/renderer/src/styles.css, src/renderer/src/components/nodecomp/nodeEdit.ts, many planning/ and test/ui/baselines files.
