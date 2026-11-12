# DAW-E4 plugin state + missing-plugin recovery — report

Agent: claude-opus
Result: partial (project side done and tested; host state channel, slot UI and in-app check -> 3540a + 3540a1)
Date: 2026-11-10

## Journey status
No creator journey changes: nothing user-visible yet (plugin inserts are not wired into the service/UI until 3530a). Music Studio journeys unchanged; old projects load and save unchanged (test).

## Why partial
"Restore on load: the host receives the blob" and the "missing plugin" slot UI need the service/UI plugin insert wiring of 3530a (queued, not done) and a new host control channel (getState/setState) that 3530a's design note does not cover. Building that channel now would touch the files 3530a owns before its senior-engineer reviewed design exists. Codex decision: build and test everything on the project side now; the host channel + UI + in-app check go to 3540a (Depends 3530a). Original text: planning/roadmap/tasks/DAW-E4-original.md.

## What / why (touched modules)
- core `src/shared/plugins/pluginState.ts` (new, pure): slot + blob types; base64/CRC-32 (pure); `readSlot`/`readChain` (per-slot `ok`/`corrupt`/`newer`, never throws); `blobProblem` (caps on string length BEFORE decoding: 16 MiB/blob, 16 slots/chain, 128 MiB/section); `slotView` (ok / missing / version-differs / corrupt / newer -> engine `host` or `pass-through`, `restoreState`, notice); `relinkCandidates`, `relinkSlot` (same uid keeps state; another plugin moves old ref + blob to `previous`; a relink that would drop a second blob is refused), `discardPrevious`, `setApplyAnyway`, `makeBlob`/`withState`/`decodeState`; `chainEditProblem` (corrupt/newer slots only carried unchanged).
- core `src/shared/music/model.ts`: new `setPluginSlots` command (track or `@master`; effects on mixer tracks, instruments on instrument tracks; empty list removes the key; one undo step "Change plugins"; 128 MiB section cap). `readMusic`/`validateSection` unchanged: slots are validated per slot, so a bad slot never makes the music part corrupt.
- core `src/shared/plugins/presets.ts` (new, pure): per-profile preset store (caps 2000 presets, 64 MiB), save/replace by plugin + name, remove, `presetSaveAllowed` (protected project needs profile encryption).
- services `src/main/pluginPresets.ts` (new): `pluginpresets.json`/`.enc` load/save (size cap before reading; locked = nothing read/refused; damaged file renamed aside, never overwritten; with encryption on a plaintext leftover is sealed aside and removed). `src/main/storage.ts`: `pluginpresets` added to the app files (converted on encryption on/off, removed with app data).
- tests `test/polySynthNative.test.ts`: the staleness check now follows `#include "..."` from synth_test.cpp instead of every src header (DAW-E3's PluginHandoff.h/PluginHostSupervisor.h, not compiled into the synth test, made it false-fail after a successful build:native — MSBuild does not relink an unchanged target). The check still fails a really stale binary.
- docs `docs/spec/2026-11-05-plugin-host-design.md` section 10 "As built". `docs/MAP.md` regenerated.

## Commits
- e82a833f cp1 model + command + presets store + tests + spec
- (this commit) polySynth staleness fix, report, follow-ups 3540a/3540a1, original text, log, STATE, Status done

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/pluginState.test.ts test/audioInserts.test.ts test/pluginScanRunner.test.ts`: tests 26, pass 26, fail 0. pluginState covers: base64/CRC vs Node; round trip (stub state `gain=0.25` byte-identical after save/reopen, `restoreState` true); missing plugin (pass-through, notice, other track ok, unrelated edit saves the slot byte-identical incl. unknown keys); relink; version/platform flag + applyAnyway; corrupt blob (checksum) + junk/newer slots -> only those slots, section `ok`, damaged slots carried byte for byte, editing them refused, non-list chain kept and not editable; caps before decoding; command rules; old project unchanged; protected project (no blob/base64/name in the envelope, reopens identical); presets (plain round trip, damaged kept aside, encrypted profile: only `.enc` files, temp folder empty, no secret bytes, locked reads nothing and refuses save).
- `npm run typecheck`: clean.
- Full suite (`node --import ./test/ts-hooks.mjs --test --test-reporter=dot ... test/*.test.ts test/*.test.tsx test/ui/*.test.ts`, same files/flags as `npm test`): 1 failure, `polySynthNative`: "native test binary is stale: run npm run build:native". `npm run build:native` succeeded (nothing relinked). Fixed the check (above); `test/polySynthNative.test.ts` then: pass 1/1 (binary ran, "pan-compensated drop -6.000 dB"). All other tests passed.
- `npm run build`: OK. `npm run docs:map`: regenerated. `npm run lint:boundaries`: pre-existing warnings only (new files in no cycle).
- Not run: `npm run test:native` (no native change in this task).

## In-app check
Not done: no UI path for plugin slots exists yet (3530a). Moved to 3540a cp4.

## Codex decisions
- Slots in `pluginSlots` beside `inserts`, not a new insert type: older builds keep the key unchanged, and the built-in chain validator (which would mark the whole section corrupt on an unknown type) stays as is.
- Blob header as JSON fields (v, encoding, bytes, crc32, pluginVersion, platform) instead of a binary header: readable by the validator without decoding; the bytes stay opaque.
- Missing / corrupt / newer slots never start a host and pass audio through; version/platform-different states are not applied without the user's choice.
- Relink never drops a blob silently (refused while two blobs would compete).
- A preset from a protected project needs the profile's encryption (no plaintext copy of protected content).
- Task text said "sonnet" for the project-format part; the runner assigned claude-opus (Model: opus in the task header). No review agent was run: no new process/IPC surface in this part; the host control channel gets the senior-engineer review in 3540a cp1.

## Security notes
Blobs: untrusted, caps checked before decoding/reading, never parsed or executed in main/renderer, CRC only for damage. Protected projects: blobs inside the encrypted envelope; no temp files. Presets: encrypted with the profile key when encryption is on; locked = nothing read.

## Readiness check (Track B)
Engineering: project-side data model, recovery rules and preset storage tested. Not ready for users: no host state channel, no slot UI (3540a after 3530a). Public-release readiness: n/a (dark, behind musicStudio once wired).

## Follow-ups
- planning/queue/3540a-DAW-E4a-plugin-state-host-and-slot-ui.md (Depends 3530a)
- planning/queue/3540a1-UIREVIEW-DAW-E4a.md

## Deviations
- In-app check and screenshot not done (no UI path) -> 3540a cp4.
- HANDOFF/CHECKLIST not updated: the stage step is not complete.
