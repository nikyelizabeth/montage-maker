# ST4-ableton-link

Agent: Claude
Result: done (Link adapter part stopped per task rule: "needs owner", licence)

## What / why
- Licence check done first: Ableton Link SDK is GPLv2+ with a proprietary option from Ableton, so it is NOT linked or vendored (owner decision 2026-11-06 section 4). Recorded in planning/roadmap/AUDIO-LICENCES-2026-11-04.md and DEFERRED-FEATURES.md. Contact and terms are from memory, unverified (no web access): marked as such. **Needs owner**: whether to request Ableton's commercial licence.
- Built (our own code, no Link code): `src/shared/music/tempoSync.ts`: `TempoSyncBackend` interface (shared with future MIDI clock/MTC), `SimulatedPeerSession`/`SimulatedPeer` (off by default, explicit enable, peer count, latest-change-wins convergence with continuous beat), `clampTempo`, `isLocalSubnetAddress`.
- Touched modules: src/shared/music (new file only), test, planning docs. No engine/IPC/UI change.

## Tests (actual output)
- `node --import ./test/ts-hooks.mjs --test test/tempoSync.test.ts`: tests 4, pass 4, fail 0.
- `npm run typecheck`: ok (no errors).
- Full npm test / build not run (not the last commit of a stage).

## Not done
- Link adapter, engine wiring (RT-safe audio clock hookup), peer count UI/help page: blocked on the licence decision; no UI shipped so no screenshots/help.
- docs/MAP.md not regenerated (no map script run; new pure shared file only).

## Follow-up
Re-queue the adapter after the owner decides on the Ableton licence.
