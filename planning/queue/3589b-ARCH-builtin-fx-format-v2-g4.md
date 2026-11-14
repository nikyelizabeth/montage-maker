# Task

Status: queued
Model: opus
Agents: claude-opus
Id: ARCH-builtin-fx-format-v2-g4
Release: 1.6.11
Lane: A
Size: small
Depends: PLAN-DAW-built-in-effects
Owns: planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md (new), src/shared/audioInserts.ts (forward-compatible reader only), src/shared/music/model.ts (insert chain validation only), test/audioInserts*.test.ts, test/ (new old-file fixtures)
Must-not-touch: native/, renderer UI, any writer of new insert types (later tasks)
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/<insert + model tests>; full npm test before the last commit

## Goal
Gate G4 (project format) for the built-in effects set. Today `insertProblem` (`src/shared/audioInserts.ts:104`) refuses any unknown insert `type` and any params array whose length differs from `INSERT_PARAMS[type]`; native `kParams = 16`, `kTypeCount = 9` (`Dsp.h:64,72`). New types (parametric EQ, saturation, utility, chorus/flanger), new parameters on existing types (reverb pre-delay/decay, delay tempo sync, limiter true-peak, key filter), more than 16 params (8-band EQ + HP/LP) and automation of built-in parameters all change the saved format. Write the design note, get manager approval, and land only the forward-compatible READER now.

## Checkpoints
1. Design note `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md`: (a) new `InsertType` ids and their stable native ids (append-only, never renumber 1–8); (b) `kParams` 16 -> 32 in native + `MAX_INSERT_PARAMS`, protocol `setInsert` params length rule; (c) new parameters on existing types: appended at the END of the params array with defaults equal to today's behaviour, so an old chain loads with identical sound; (d) automation addressing for built-in params (lane `param` = insert id + param key, alongside `pluginParam`/`pluginMix` in `src/shared/music/automation.ts`); (e) user preset file format (`montage-insert-preset` version bump rules); (f) compatibility: what 1.6.10 and older do with a project that uses new types (they refuse it) and how we limit harm: new types are written ONLY when the user adds one; automatic backup before the first save that writes a new type; read-only fallback stays; (g) old-file test list. Done when: the file exists with an explicit `Approved: pending` line and the manager is asked in the report.
2. Forward-compatible reader (safe even before approval): an unknown insert type or a longer params array no longer makes the WHOLE project invalid; the insert is kept verbatim (round-trips byte-for-byte), shown as "Unavailable effect (made with a newer version)" and passed to the engine as bypassed. Done when: tests prove (i) every existing old-file fixture still loads and saves identically, (ii) a chain with an unknown type loads, saves unchanged and is bypassed in the graph, (iii) out-of-range values on KNOWN params are still refused (never silently clamped).
3. Report planning/reports/ARCH-builtin-fx-format-v2-g4.md with `Result: done` for the reader and "manager G4 approval requested" for the format. Status: done.

## Rules
Gate G4: versioned migration + automatic backup + old-file tests. Builders of 3589c–3589g must read `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` first and stop with `Result: waiting` (naming this gate) if it does not say `Approved: yes`. Never quarantine data-integrity tests.

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- Append-only params and type ids are the safest format change: old chains keep their sound, new builds read old files unchanged.
- The forward-compatible reader ships first so that 1.6.11+ builds never refuse a project made by a later build because of an effect.
