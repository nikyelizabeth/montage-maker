# Built-in effects: project format v2 (Gate G4)

Task: ARCH-builtin-fx-format-v2-g4 (1.6.11). Author: claude-opus, 2026-11-13.
Approved: pending

Builders of 3589c–3589g read this first and stop with `Result: waiting` (naming ARCH-builtin-fx-format-v2-g4) unless the line above says `Approved: yes`.

## Today (1.6.10 / develop at 677c4b12)
- `src/shared/audioInserts.ts`: `INSERT_TYPES` 8 ids, `INSERT_TYPE_ID` eq 1 … reverb 8, `MAX_INSERT_PARAMS = 16`, `MAX_INSERTS = 6`.
- Native `native/audio-service/src/Dsp.h`: `kParams = 16`, `kTypeCount = 9` (0 = none), `kMaxInserts = 6`.
- Protocol `audioProtocol.ts` `setInsert`: `kind` 0..8, `params.length <= MAX_INSERT_PARAMS`. Graph validator `audioGraph.ts`: `MAX_GRAPH_INSERT_PARAMS = 16`, `MAX_INSERT_KIND`.
- A saved insert is `{ id, type, bypass, mix, params[] , ...unknown keys }` inside `tracks[].inserts` / `master.inserts` of music format version 1.
- Before this task an unknown type or a params array of the wrong length made the WHOLE music section corrupt (read-only, editing off).

## (a) New insert types and native ids (append-only)
| type id (saved) | native id | task |
|---|---|---|
| eq, highpass, lowpass, compressor, limiter, gate, delay, reverb | 1–8 | existing, NEVER renumbered |
| `parametricEq` (8 bands + HP/LP) | 9 | 3589c |
| `saturation` | 10 | 3589d |
| `utility` (gain, width, polarity, mono, swap) | 11 | 3589e |
| `chorus`, `flanger` | 12, 13 | 3589f |
Rules: ids only appended; a removed type keeps its number reserved; the saved `type` string is the identity (the native number is only the wire id). `kTypeCount` grows with the table; `audioProtocol` `kind` and `audioGraph` `MAX_INSERT_KIND` move with it in the same commit, with the Dsp.h parity test (`test/audioInserts.test.ts`) extended.

## (b) Parameter count 16 -> 32
- Native `kParams` 16 -> 32; `MAX_INSERT_PARAMS` and `MAX_GRAPH_INSERT_PARAMS` 16 -> 32 in the same commit (3589c, which needs 8×3 + HP/LP = 28).
- `setInsert` rule: `params.length <= MAX_INSERT_PARAMS`; missing trailing params take the type's defaults (unchanged rule). The protocol version is bumped (setInsert with > 16 params requires the new version; `requiredVersion`), so a new app never sends 17+ params to an old service.
- RT safety: `InsertParams.p[kParams]` atomics and `St::lastP` grow; no allocation added on the audio thread; rt_test allocation fixture re-run.

## (c) New parameters on existing types
- Appended at the END of that type's params array, never inserted or reordered. Each new param's default reproduces today's sound exactly (e.g. reverb pre-delay 0 ms; delay tempo sync off; limiter true-peak off; compressor/gate key filter off).
- Reader rule: a known type with FEWER params than this build's table is an old file -> filled with the defaults on load in a versioned migration step (music format version bump, see (f)); never silently clamped. A known type with MORE params than this build knows is "unavailable" (below).
- Old chains therefore load with identical sound; null tests (rendered old fixture vs. pre-change render) are part of each builder task.

## (d) Automation of built-in parameters
- New lane props alongside `pluginParam` / `pluginMix` in `src/shared/music/automation.ts`: `insertParam` (`param.slot` = insert id, `param.id` = the param KEY from `INSERT_PARAMS`, e.g. `threshold`) and `insertMix` (`param.slot` only).
- Addressed by stable insert id + key, never by array index, so appended params and reordering a chain keep lanes valid. Values stored in the param's real unit, range-checked against the table (out of range refused, not clamped). A lane whose insert or key is missing is kept and shown as orphaned (same rule as plugin lanes).
- Old builds: an unknown lane prop already makes the section read-only today; that is acceptable because automation lanes are only written when the user automates a built-in param.

## (e) User preset files (`montage-insert-preset`)
- Version 1 = today's `{ format: 'montage-insert-preset', version: 1, type, mix, params }`.
- Version stays 1 when a preset uses only types/params a 1.6.10 build knows; it is written as version 2 when it uses a new type or appended params. A reader refuses a preset with a newer version or an unavailable type with a clear message ("made with a newer version"), never partially applies it.
- Factory presets stay frozen per id; new factory presets get new ids.

## (f) Compatibility and harm limits
- 1.6.10 and older: refuse a project whose chains use a new type or extra params (whole music section corrupt -> kept unchanged, read-only). Cannot be fixed retroactively.
- 1.6.11+ (this task, landed): the forward-compatible reader. Unknown type or extra params -> insert kept verbatim (round-trips byte-identical, unknown keys kept), shown as "Unavailable effect (made with a newer version)", can be moved/removed/copied but not changed, sent to the engine as an empty bypassed position (`insertRequest` kind 0), and the mix render refuses (`musicAudioLimitations`) so no file is silently made without the effect. Known params out of range and malformed inserts are still refused.
- New types / params are written ONLY when the user adds such an effect (never by opening or re-saving).
- Before the FIRST save that writes a new type or appended params into a file that did not have them, the project writer makes an automatic backup (same path as the migration backup, `musicNeedsMigration` style check extended to "chain format grows").
- A music format version bump (v1 -> v2) happens with the first builder task that changes the meaning of saved data (3589c); `MIGRATIONS[1]` is pure, keeps unknown keys, and fills appended defaults. Read-only fallback for newer formats stays.

## (g) Old-file tests
- Landed: `test/fixtures/inserts/chains-1.6.10.json` (8 types, preset and edited values, bypassed insert, extra `name` key) and `chains-newer.json` (unknown types with an unknown field, reverb with appended params, 22-param master EQ) in `test/audioInsertsCompat.test.ts`: load + save byte-identical, second cycle identical, unrelated edit keeps chains, graph bypass, render refusal, known-param range check.
- Each builder task adds: the 1.6.10 fixture still loads with identical chains and renders null-identical to the pre-change output; a fixture of its own new type round-trips; a 1.6.11 reader fixture (a file saved by the new build) is unavailable-but-kept on the 1.6.11 reader logic; preset v1 files still apply.

## Manager question
Approve (a)–(g) as the G4 format for 3589c–3589g? On `Approved: yes`, the manager moves the `*-after-3589b` / `*-waiting` tasks from queue-hold back to queue.
