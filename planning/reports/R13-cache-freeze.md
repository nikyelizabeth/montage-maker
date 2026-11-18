# R13-cache-freeze — cached mix / frozen stem status + invalidation rules (dark)
Agent: claude-opus
Result: done (both checkpoints met inside Owns; the status is not shown in the UI yet, see Follow-ups)
Date: 2026-11-18
Release: 1.6.15 · Lane A · Size medium

## Earlier "waiting" sessions were wrong
Sessions 1-4 reported `waiting` on R13-combined-mix. That task was already done: commit de34636af, and planning/reports/R13-combined-mix.md says `Result: done`. Its queue-hold file is gone. This session checked the commit and the report, then did the task.

## What and why
The roadmap's Combined row lists "live link / cached mix / frozen stem shown". A cache may stand in for live playback or export only while the inputs it was rendered from are unchanged. This task adds the pure model that decides that.

New module `src/shared/music/freezeStatus.ts` (pure, no I/O, no Electron):
- `makeFreezeRecord(section, scope, renderedAt, opts)` creates a `FreezeRecord` with a fingerprint of the audible inputs of the scope, split into parts: timebase, sources, clips, midi, effects, mixer, master, automation, other. Scope is `mix` or `stem` of a track.
- `freezeStatus(raw, section, opts)` returns one of:
  - `fresh`;
  - `stale`, with the changed parts and neutral status texts;
  - `orphaned` (the stem's track was deleted);
  - `invalid` (unknown version, malformed data, or parts that don't match the fingerprint).
  It accepts unvalidated data and never throws.
- `canUseCache(status)` is true only when the status is `fresh`.
- `musicLinkStatus(section, records)` picks the mode and its label. A fresh cached mix wins. Otherwise fresh frozen stems are used. Otherwise the music plays over the live link, and the label gives the reason (for example "Live link (cached mix out of date: levels or routing changed)").

Invalidation rules (safety-first):
- **Excluded by an explicit list of non-audible fields**:
  - section: markers, loop, punch, keySig, analysis, midiVisual, drumPatterns, drumSeed, sync, version;
  - track: name, note, color, icon, locked, recordSafe, recordOnSignal;
  - clip: game metadata;
  - source: name, game metadata.
  
  Everything else is fingerprinted, including keys this build does not know. An unknown change therefore causes a needless re-render; it never lets a stale cache play.
- A source with a `contentHash` is fingerprinted by its content, not its path, so relinking to the same bytes stays fresh. Without a hash, the path counts.
- Media from the video project or the Library: the caller passes `mediaIdentity`. Without it, only the reference is fingerprinted.
- **Stems are pre-fader, post-insert.** The track's own fader, pan, mute, solo, soloSafe, sends, output, surroundPan, parent and the `frozen` link do not invalidate its stem. The freeze command writes `frozen` and the mute right after the render.
- **A stem includes its feeders**, with all their audible fields, found recursively: group children (`parent`), `output.to`, sends into it, and the instrument track behind an `instrumentOutput` aux. Changes on unrelated tracks never invalidate it.
- The fingerprint is two cyrb53 halves (`hashString`, about 106 bits). It is not cryptographic and holds no project text: the test checks that track and file names don't appear. It is safe to put in cache indexes.

Touched modules: `src/shared/music/freezeStatus.ts` (new), `test/cacheFreeze.test.ts` (new), `docs/help/music/freeze-status.md` (new), `docs/MAP.md` (regenerated: core 487 -> 488 files, music/ 138 -> 139). No native, RT, IPC, project-format or UI change. Nothing is persisted yet, so there is no format change.

## Checkpoints
| # | Done when | Evidence |
|---|---|---|
| 1 Freeze/cache status model | unit tests PASS | `freezeStatus.ts`. cp1 tests cover: JSON round-trip and parse, key-order independence, no project text, orphaned and invalid records (11 malformed or tampered inputs, all `invalid` and unusable), link-mode labels. |
| 2 Invalidation + help | fixtures prove stale detection | The fixture section has drums, a bass track in a group bus, vox with a send to a reverb aux, an instrument track, MIDI, automation and two sources. Tests show: 9 non-audible edits stay fresh; 16 audible edits are stale, each naming exactly the expected part; a sample-rate change is stale; stems ignore their own post-fader edits but go stale on their content and on feeders (bus child, send source, a new child track), never on unrelated tracks; a change to external media identity is stale. Help page `docs/help/music/freeze-status.md`. |

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/cacheFreeze.test.ts` -> `tests 11 / pass 11 / fail 0`
- `npm run typecheck` -> clean (one TS2352 cast in the test fixed first)
- `npm run docs:map:check` -> stale after the new file; `npm run docs:map` regenerated it ("Generated docs/MAP.md (2565 inventoried files)")
- Full `npm test`, run 1: `tests 5975 / pass 5963 / fail 2 / skipped 10`. Neither failure is in this task's files:
  - `test/automationWire.test.ts` "engine session … re-sends after a restart" got an extra `setAutomation`. This is a timing flake under load: the file alone passed `tests 5 / pass 5 / fail 0`.
  - `test/tmpMeasureFrameDrift.test.ts` is another agent's scratch file. It was gone by the re-run ("Could not find").
- Full `npm test`, final run: `tests 5974 / pass 5964 / fail 0 / cancelled 0 / skipped 10`.
- `npm run build`: not run, because nothing in the UI or build changed. `test:native` and the RT soak: not run, because nothing in native or the RT path changed.

## UI self-review
No UI change. The help page says plainly that the status is not shown in the app yet and that music plays live until then.

## Follow-ups (not written to planning/queue: outside Owns; manager please queue)
Proposed **R13-cache-freeze-wire** (lane A, opus, medium; depends on R13-combined-mix-wire). Steps:
1. Store a `FreezeRecord` next to each cached mix or stem render. Put it in the cache index and keep protected projects inside the sealed project. This is an additive optional field.
2. Make the D16 instrument freeze write a stem record.
3. Show `musicLinkStatus().label` on the Combined card and in the export report.
4. Make export and playback use a cache only when `canUseCache` is true.
5. Supply `mediaIdentity` from the media index.
6. Add the page to `docs/help/COVERAGE.md`, run `npm run help:offline:gen` (outside these Owns), and take harness shots.

Known limit: insert sidechain inputs from other tracks are not treated as feeders. Feeders cover parent, output, sends and instrumentOutput only. Add sidechain sources to `feeders()` when sidechains exist in the model.

## Decisions
- Excluded fields are listed explicitly (safe default: unknown = audible).
- `sync` (video offset) does not invalidate the music cache, because the offset is applied when the mix is combined with the video (renderCombinedMix).
- Stems are pre-fader, post-insert.

## Files committed / restored
Committed: src/shared/music/freezeStatus.ts, test/cacheFreeze.test.ts, docs/help/music/freeze-status.md, docs/MAP.md, planning/reports/R13-cache-freeze.md, planning/CODEX-TASK.md (STATE + Status), planning/CODEX-LOG.md. Other agents' staged or modified files were left untouched.

## Manager: delete
none
