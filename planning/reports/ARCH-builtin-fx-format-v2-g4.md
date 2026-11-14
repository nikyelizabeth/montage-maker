# ARCH-builtin-fx-format-v2-g4 — report

Agent: claude-opus
Result: done (forward-compatible reader landed); **manager G4 approval requested** for the format note.

## Journey status
No journey regressed: old projects load, play and render exactly as before (old-file fixture byte-identical; full suite green). New: a project made by a later build with new effects no longer locks the whole music section — it opens, plays with those effects bypassed, and refuses only the mix render.

## What / why
1. **Design note** `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` (`Approved: pending`): (a) append-only type ids 9–13 (parametricEq, saturation, utility, chorus, flanger), 1–8 never renumbered; (b) native `kParams` and `MAX_INSERT_PARAMS`/`MAX_GRAPH_INSERT_PARAMS` 16 -> 32 with a protocol version bump; (c) new params appended at the end with defaults = today's sound, fewer-than-table = migration fill; (d) automation `insertParam`/`insertMix` addressed by insert id + param KEY; (e) preset file version 1/2 rule; (f) 1.6.10 refuses new types (cannot be fixed), 1.6.11+ reader keeps them, new types written only on user add, automatic backup before the first save that writes them, music format v1 -> v2 with the first builder task; (g) old-file test list.
2. **Reader** (`src/shared/audioInserts.ts`): `insertProblem` accepts an insert with an unknown well-formed type id or extra appended params (finite numbers, at most `MAX_FOREIGN_INSERT_PARAMS` = 64); known params keep their range check (never clamped); fewer params than the table, bad ids/flags/mix/NaN are still refused. New `insertUnavailable`, `isKnownInsertType`, `UNAVAILABLE_INSERT_LABEL`. `insertRequest` sends an unavailable insert as an empty bypassed position (kind 0). `changeInsert` refuses changing an unavailable insert (move/remove/copy allowed, verbatim).
3. `src/shared/audioPlayback.ts` `sectionToGraph`: no longer refuses the whole graph for an unknown type (it plays bypassed). `src/shared/music/availability.ts`: render limitation now covers both unknown types and appended params: "Unknown insert effects (made with a newer version)".
4. `src/renderer/src/components/music/InsertStrip.tsx`: crash guard — an unavailable insert shows "Unavailable effect (made with a newer version)", bypass toggle and parameter panel disabled, move/remove still work.

## Codex decisions / deviations
- **Files outside Owns** (`audioPlayback.ts`, `availability.ts`, `InsertStrip.tsx`, `test/builtinFxWiring.test.ts`): needed for checkpoint 2(ii) "bypassed in the graph" (sectionToGraph refused before) and to keep the mixer from crashing (`INSERT_PARAMS[unknown].map` throws) once such a project loads. InsertStrip change is a guard only (no new UI); safest option chosen.
- Render stays refused for unavailable inserts (safest: never write a mix file without an effect the project asks for). Live playback plays them bypassed with the existing limitation notice.
- A known type with MORE params than this build knows is treated as unavailable (old build cannot know the meaning of the extra values).
- The changed 3589a assertion in `builtinFxWiring.test.ts` (unknown type refused by sectionToGraph -> now plays as a bypassed position) is the intended behaviour change named by this task, not a weakened test; the render refusal is still asserted (`musicAvailability.test.ts`, `audioInsertsCompat.test.ts`).
- No in-app check: the guard is a pure render branch; unit tests cover the data path. Visual check of the unavailable row is left to 3589h (UI builtin-fx editors), which touches this strip.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/audioInsertsCompat.test.ts test/audioInserts.test.ts test/builtinFxWiring.test.ts test/musicAvailability.test.ts`: tests 21, pass 21, fail 0.
  New `test/audioInsertsCompat.test.ts` (6 tests): fixtures `test/fixtures/inserts/chains-1.6.10.json` and `chains-newer.json` load + save byte-identical (twice, and after an unrelated edit); old chains have nothing unavailable and render; newer chains bypassed in the graph (kind 0), graph validates, render refused, section unchanged, setInsert request valid; unavailable inserts move/remove/copy verbatim, never change; known params out of range still refused, malformed newer inserts refused, malformed section still corrupt.
- `npm run typecheck`: clean.
- Full `npm test`: tests 4473, pass 4470, fail 0, cancelled 0, skipped 3.
- `npm run docs:map`: regenerated (1964 inventoried files).

## Commits
See CODEX-LOG line / Output (single commit for this task).

## Follow-ups
- Manager: set `Approved: yes` (or comment) in `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md`, then move the 3589c–3589g `*-after-3589b` / `*-waiting` tasks from queue-hold to queue. No new queue file needed: the remaining work is already queued as 3589c–3589j.
