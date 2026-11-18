# FIX-REVIEW-1.6.14-ml — medium and low findings of REVIEW-1.6.14
Agent: claude-opus
Result: done (L3 deferred to a follow-up, reason below)

## What and why
All fixes are in Labs features that are off by default. No native change, no new project field, no protocol bump.

| # | Fix | Files |
|---|-----|-------|
| M5 | `ratioFromBpms` returns `sourceBpm / projectBpm` (E9 ratio = output length / base length). 100 → 150 BPM is now 0.667× (a 2 s loop lasts 1.333 s). Summary text reads `100 → 150 BPM (0.667×)`. | `src/shared/music/samplePreview.ts` |
| M2 | `withoutInactiveTracks` also drops `midi.clips` of removed tracks (input unchanged), so an inactive instrument track with clips no longer makes `buildInstrumentScore` refuse every playback and render. | `src/shared/music/inactiveTracks.ts` |
| L4 | Option (b): comment and help now say hosted plug-ins of an inactive track stay loaded (settings kept, no audio). Option (a) would close and reopen slots, which risks plug-in state; not a small change. | `inactiveTracks.ts` header, `docs/help/music/inactive-tracks.md` |
| M3 | Same-track follow moves of the whole command (a batch may move many clips) are collected per curve and delta and planned ONCE over the union of moved points. Adjacent clips with boundary points moved together keep both points and values. | `src/shared/music/automationFollow.ts` |
| M4 | Write current / snapshot / relative write add guard points one position outside [lo, hi] holding what the curve plays there now (skipped where a point already sits, before 0, or where nothing would change). Also fixed: relative write on a one-position range no longer adds the same point twice. | `src/shared/music/automationWriteSelection.ts`, help page |
| M1 | Main resolves the engine track from the running host's own wire map: the renderer sends the track **id** (`NoteRepeatSetBody.trackId`); `noteRepeatWireFields` maps it through `liveInstrumentWire` (set by `LiveInstruments` when a host starts, cleared on stop; owner-checked). A track the host does not play (no clips, muted) gives `enabled:false`, so the renderer keeps its host-timer. The renderer republishes when the transport starts/stops (host start/retire), when the transport seq restarts (service restart), and again 500 ms later; only while Labs note repeat is on. | `src/shared/music/noteRepeat.ts`, `src/main/instrumentLive.ts`, `src/main/audioIpc.ts` (noteRepeat:set + 2 imports), `src/renderer/src/store/noteRepeat.ts`, help |
| L1 | Body is spread FIRST: `validateRequest({ ...fields, type: 'noteRepeatSet', id: 1 })`; `noteRepeatWireFields` also strips `type`/`id`/`trackId` from the body. | `audioIpc.ts`, `noteRepeat.ts` |
| L2 | Each held pitch remembers its path at pad down (`note` or `host-timer`); pad up uses it, so a path flip cannot leave a stuck note. | `store/noteRepeat.ts` |
| L3 | NOT done: there is no renderer-visible test-hooks flag (the other harness globals such as `__mmSamplePencil`, `__mmEditIndex` are ungated too). Adding one needs preload/main edits outside this task's Owns. Follow-up `planning/queue-hold/3802z1ma-noterepeat-test-hook-gate.md`. Risk stays low: renderer-only, no extra IPC power. | — |

Also changed (needed by M5, outside Owns): `test/laneBFeaturesEdgeCases.test.ts:284` asserted the inverted ratio 1.5; now 100/150.

## Commits
- dfebd7966 cp1+2+6: M5, M2, L4
- 5df35ca79 cp3+4: M3, M4
- (this commit) cp5: M1, L1, L2; report, log, follow-up

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/samplePreview.test.ts` → tests 8, pass 8, fail 0
- `test/inactiveTracks.test.ts` → tests 8, pass 8, fail 0 (new: inactive instrument track with a clip; score builds, one fewer wire track)
- `test/automationWriteSelection.test.ts test/automationFollow.test.ts` → tests 17, pass 17, fail 0 (new: grouped move with boundary points; outside-range values unchanged for write current, snapshot and relative; +3 dB after the last point)
- `test/noteRepeat.test.ts` → tests 10, pass 10, fail 0 (new: clip-less first instrument track maps the drum track to host track 1, not 2; a track the host does not play turns repeat off; body cannot choose type/id; `LiveInstruments` publishes and clears the wire map)
- `npm run typecheck` → clean
- Full suite, first run: tests 5931, pass 5920, **fail 1**: `test/laneBFeaturesEdgeCases.test.ts:275` "sample preview: both sync on…" — `actual: 0.6666666666666666, expected: 1.5` (it pinned the M5 bug). Fixed; that file re-run: 15/15 pass.
- Full suite, final run: `# tests 5931 # pass 5921 # fail 0 # cancelled 0 # skipped 10`
- `npm run build` → built (main, preload, renderer) with no errors.

(The full suite was run three times rather than once: `npm test` output was cut off in the middle by the tool, so I ran it again with a TAP file to find the failing test, then did the final run.)

## UI self-review
There are no visible UI changes: only the behaviour behind existing Labs controls and the help text changed. No screenshots.

## Notes / limits
- M3: moves of the same curve by DIFFERENT deltas in one batch still plan separately (same as before for that case). Follow-up checkpoint 2.
- M4: guard points reproduce linear segments exactly. An eased segment that crosses a range edge is re-shaped up to the guard point.
- M1: host start can land just after the transport event; the extra republish after 500 ms covers that. Pads pressed in that gap use the host timer, so they never go silent.
- Automation allow-list: no command id added.

## Follow-ups
- planning/queue-hold/3802z1ma-noterepeat-test-hook-gate.md (L3 gate + M3 different-delta case)

## Manager: delete
- none
