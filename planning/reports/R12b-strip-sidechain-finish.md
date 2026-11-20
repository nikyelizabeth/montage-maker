# R12b-strip-sidechain-finish — report

Agent: claude-opus
Result: done
Journey status: Music Studio mix journey gains "duck music under a voice" end to end (pick key in the strip → hear it → export mix/stems ducked → undo). No passing journey stage regressed (full npm test 0 fail).

## What and why
Finished the built-in compressor/gate sidechain key started in R12b-strip-sidechain-routing (cp1 c80801fa2, cp2 903d3b7b1).

### cp1 — engine evidence (commit ffef86da1)
- (a) rt_test `testSidechainKeyAutomatedAndStem`: a threshold lane (-40 → -20 dB) on the keyed compressor, so runChainAutomated cuts blocks into 64-sample cells with the key offset per cell: identical at 64/333/4096-frame blocks and 0/3 workers (max |diff| 0), live == offline (0), no allocation; the lane acts (+5.97 dB less ducking at the -20 dB end).
- (b) Stems. **Decision: the key follows the FULL-MIX source.** A stem solos its own tracks, which silenced the key source and stopped the ducking. New pure `src/shared/music/stemsKey.ts` (`stemKeyPlan`) solos every key source that plays in the full mix but not in the stem (plus its own key sources and the tracks that feed it), and `sectionToGraph(..., keyOnly)` renders those tracks key-only: no output, sends leaving the key-only set dropped; a source muted in the full mix stays a silent key. Wired through the stem job (`audioPlaybackIpc.stemJob` → `ClipSession.sync(..., keyOnly)`). Playback and the full mix are unchanged (no keyOnly).
  - rt fixture: music stem with a key-only voice == full mix right channel (0 diff), also with a limiter on the voice; key-only stem live == offline; a silenced voice gives 0.00 dB ducking.
  - native (real service) `audioStemsNative` keyed null test: stems sum to the mix within 1 LSB; music stem ducked 11.50 dB vs a plain-solo stem.
- (c) full `npm run test:native`: 128 tests, 126 pass, 0 fail, 2 skipped, 82.6 s (no time-limit stop this time).
- (d) soak: `soak:rt` got a `keyed` option (t0 keys 4 compressors + 1 gate). 60 s per size, 64/256/512/1024: unkeyed 0 xruns / 0 overruns; keyed 0 xruns / 0 overruns (cpu avg 2.81/2.41/2.34/3.47 % vs 2.35/2.70/3.12/2.61 %). Synthetic pacer on this PC, NOT under QUIET (other lanes may have been active): valid only as a keyed-vs-unkeyed comparison, not as a hardware soak.

### cp2 — UI picker + undo (commit deb212ed3)
- `InsertEditor` gets an optional `keySource` picker (shared ui `Select`) rendered right after **Key input** for compressor/gate on tracks (master: none).
- `insertEditorModel.keyedChain`: a track pick sets `keyFrom` AND Key input = External in ONE `setInserts` (undo label "Set key source"); None removes `keyFrom` and leaves Key input.
- `keyRouting.keyStatus`: whether a stored key plays and why not. A key that does not play stays listed "(not playing)", tooltip "Not playing: <reason>".
- `StripThumb`: "K" mark top-left (accent; grey when bypassed) and "key from <track>" in its label while the key plays.
- Ctrl K: not registered (insert parameters are not registered in Ctrl K; the task said only if that pattern exists).

### cp3 — harness + help (this commit)
- `planning/app/checks/strip-sidechain-key.mjs` (desktop mode): one stereo WAV (L voice burst from 3 s, R quiet music tone) imported, saved project patched to two tracks on the clip (Music hard right with compressor -30 dB / 8:1, Voice hard left), reopened, null clock at 48 kHz; picks Voice in the real picker; save shows keyFrom + Key input External; K mark; exports the mix; Ctrl Z; exports again.
  - 1366x768 passAll, 1440x900 passAll: **music -36.99 dBFS before the voice, -56.64 dBFS under it: ducked 19.65 dB; after Ctrl Z 0.00 dB** (the same 19.65 dB the engine fixture measures).
- Shots (14): `planning/app/shots/strip-sidechain-key-picker-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png`. Read: mirage, light, hardware (1366), hc (1440).
- Help: `docs/help/music/strip-mid-side.md` Limits line replaced by "Duck music under a voice" (steps, undo, muted source = no ducking, K mark, candidates/not playing, export + stems behaviour, presets don't carry keys) with `images/strip-sidechain-key.png` (light, real shot); `effects.md` Key input line updated.

## Self-review (no board for this control; compared with the existing editor grid)
| element | expectation | app | status |
|---|---|---|---|
| Key source position | next to Key input | right after Key input in the grid, same row | fixed |
| control | shared library | ui `Select` (native list, keyboard/typeahead) | ok |
| themes | readable in all 7 | mirage/light/hardware/hc read: label, value, focusable select readable | ok |
| K mark | visible, not over the curve | top-left tag, accent text on panel bg; curve runs bottom-left → top-right | ok |
| spacing | grid gap to neighbour | select ends ~5 px before the "Key high-pass" label at both sizes (the knob label is wider than its knob) | minor, polish backlog |
| label size | — | "Key source" uses the field label like knob labels; "Key input" uses the smaller segmented label | minor, existing pattern |

## Tests (real output)
- `npm run test:rt`: ALL PASSED (0/1/3 workers) incl. new fixtures.
- `npm run test:pdc`: all PDC tests passed.
- `npm run test:native`: tests 128, pass 126, fail 0, skipped 2.
- `stripSidechainKey` 9/9; `audioStemsNative` 3/3; stem/pump/render/playback suites 39/39; `stripKeySource` 3/3; editor/strip suites 44/44.
- Full `npm test`: tests 5322, pass 5314, fail 0, skipped 8.
- `npm run typecheck`: clean. `npm run build`: ok.

## Deviations
- Files outside the listed Owns, needed for the stem decision (minimal, one optional argument each): `src/shared/audioPlayback.ts` (sectionToGraph `keyOnly`), `src/main/audioPump.ts` (sync passes it), `src/main/audioPlaybackIpc.ts` (stem job uses stemKeyPlan), `test/native/audioStemsNative.test.ts` (keyed null test). Owns named `stems*.ts`; the new module is `src/shared/music/stemsKey.ts`.
- `docs/MAP.md` was dirty on entry (and planning/* files): not regenerated or committed (manager decision: only if clean on entry). New source file `src/shared/music/stemsKey.ts` should appear on the next MAP regeneration.
- Harness: the relaunched app opens the PC's output device (rate ≠ 48 kHz project), so a mix export after `app.open` failed with "clip sample rate differs from the engine rate" with or without a key; the check switches to the 48 kHz null clock (test hook) before each export. Possible product follow-up: export of a 48 kHz project while the device runs at another rate (not investigated here, not caused by this task).

## Follow-ups
- UI review already queued by the parent: 3712aab1 (UIREVIEW).
- Polish: widen the Key source cell or give "Key high-pass" room (5 px gap).
- Possible: export after reopen when the device rate differs from the project rate (see deviations) — needs a reproduction outside the harness first.

## Manager: delete
- none

## Re-promotion note (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it had finished. No checkpoint was redone and no code changed. Checked on HEAD bf379169c:
- cp1 ffef86da1, cp2 deb212ed3, cp3 32d3de513, UIREVIEW 57e881948 and its fix 677b91298 are all in history; `git merge-base --is-ancestor 677b91298 HEAD` exit 0.
- Re-run: `node --import ./test/ts-hooks.mjs --test test/stripSidechainKey.test.ts` → tests 9, pass 9, fail 0.
- Polish follow-up "widen the Key source cell" was done by FIX-R12b-strip-sidechain-review (677b91298).
Result: done
