# MX-racks report

Agent: claude
Result: partial (model, command and control-plane logic done; native runtime and rack UI moved to `planning/queue/2300a11b-MX-racksb-runtime-ui.md`)

## What / why
Checkpoint 1 (audit) and the pure half of checkpoint 2. The rack data model lives in `src/shared/music/rack.ts`, with no Electron, native or UI dependency.

- `track.rack` is an optional sibling, not inside `instrument`. `MUSIC_VERSION` stays 1 and unknown fields are preserved. `readRack` returns null for an unreadable blob, so the blob is kept and bypassed and never fails the section.
- `rackProblem` validates the rack:
  - A layer's `deviceRef` must be the id of an existing slot in the same track's `pluginSlots`. A path or a missing slot is refused.
  - Caps: 8 layers, 8 macros, 8 targets per macro, voice cap 1..64.
  - Key range is 0..127 and velocity range is 1..127.
- `setRack` is a `MusicCommand` (label "Change rack", `null` removes the rack, family `rack`), so it goes through the existing undo. It is not added to `exposed-commands.json`.
- `compileRackSnapshot`, `routeRackNote`, `foldRackMacros` and `RackVoices` are control, test and export code only. The snapshot is plain numbers and booleans with no plugin identity.
  - Key and velocity zones have linear edge fades.
  - Layers past slot index 3 (`MAX_HOSTED_SLOTS` = 4), missing slots and bypassed layers pass through with a notice.
- Voice cap policy (documented overload behaviour): `dropOldest` ends the oldest voices to make room, `dropNewest` refuses the whole note, and every drop is counted. A note wider than the cap is clamped.

## Touched modules
`src/shared/music/rack.ts` (new), `model.ts` (the `setRack` op, `runSetRack`, import, label), `musicModelComplexityHelpers.ts` (family `rack`), and `test/music-racks.test.ts` (new).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/music-racks.test.ts`: tests 7, pass 7, fail 0.
- `node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicModelDispatch.test.ts test/commands.test.ts`: tests 44, pass 44, fail 0.
- `npm run typecheck`: clean.
- Not run: full `npm test`, `build:native` and the qaUi suite. No UI or native files changed in this commit. They are required in the follow-up before the final commit.
- Harness paused.

## Not done (in 2300a11b)
- Native SourceHost wiring that reads the snapshot.
- The Music rack UI panel.
- Preview/export agreement fixture.
- Protected-project canary test.
- MAP regeneration (not run: no MAP-linked contracts changed beyond a new shared file).

## Acceptance status
| Acceptance | Status |
|---|---|
| Rack graph undoable, unknown fields preserved | done (tests) |
| Voice cap enforced under overload, policy documented | done (pure model); the callback side is open |
| Preview/export agree | open (2300a11b) |
| Protected projects encrypt rack state | open (2300a11b): the rack lives in the track, so it is sealed with the section, but the canary proof is not written |
| Additive format, behind `musicStudio`, nothing in exposed-commands | done |

## Patent
Key/velocity zone layering and macro mapping are the textbook sampler/instrument-rack approach. No new filing-relevant technique; PATENT-CHECKLIST was not re-read beyond the contract's skim.

## Deviations
The task text expected model, runtime and UI in one session. The native runtime and UI remain because I did not get to them, and the rack's pure model needed to land first for them to build on.
