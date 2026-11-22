# TL-retime-map — SF-1 speed-curve mapping (pure model)

**Agent:** Claude
**Release:** 1.8.0
**Result:** done

## What / why
Variable speed (ramps) added **on top of** the constant `Remap.speed` (never a fork). Pure model, ops, migrate; no UI (TL-retime-ui) and no preview/export wiring (TL-retime-render).

## Design (additive)
- `Remap.ramp?: SpeedKey[]` (`{t: output seconds from clip start, speed}`), 2–32 keys, speed 0.25–4, linear between keys, held outside. `cleanRamp` sorts/clamps/dedupes; flat or <2 keys is not a ramp.
- `speed` stays stored as the constant fallback older builds play. Project `requires` `speed-ramp` (new in `KNOWN_FEATURES`, stamped only for a valid, non-freeze ramp), so older builds open but refuse to save over it.
- `rampSourceAt` (integral), `rampOutputAt` (bisection inverse), `rampSpeedAt`; `sourceSpan` / `remapTime` / `isRemapped` / `speedBadge` honour the ramp; constant path byte-identical (flat ramp == constant in test). Freeze ignores a ramp; reverse + ramp supported.
- **Frame-blend policy:** deferred — nearest source frame (optical flow is deferred in 90-DEFERRED). **Audio policy:** ramped clips are silent (`clipAudible` false), like reverse; render task wires it.
- Ops: `setClipRamp` (ripple re-fits length to the same source), `rampRefusal`; `setClipSpeed` with a constant speed clears the ramp. Oplayer op `clip.ramp` (`keys` as "seconds:speed" strings — the op param spec has no number-pair array — or `clear`). `normalizeSpeeds` repairs/drops junk stored ramps. `ClipInstance.ramp`, `Clip.ramp` and `generate.ts` carry it through.
- Protected/decoy: no plaintext path added; nothing added to `docs/automation/exposed-commands.json`.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/speedRamp.test.ts test/speed.test.ts test/conform.test.ts test/edit.test.ts test/migrate.test.ts` → tests 27, pass 27, fail 0.
- `test/oplayer*.test.ts opsApproval decoy automationOps assistant automation` → tests 74, pass 74, fail 0.
- `npm run typecheck` → clean. `npm run docs:map` regenerated MAP.
- Full `npm test`/build not run (not the last A feature of the stage per this session; TL-retime-render follows).

## Follow-ups
TL-retime-ui (1700a11), TL-retime-render (1700a12) consume `activeRamp`/`rampSourceAt`/`clipAudible`.

Dirty planning/app tree on entry was not committed.
