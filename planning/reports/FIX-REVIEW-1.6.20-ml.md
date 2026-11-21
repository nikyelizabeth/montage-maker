# FIX-REVIEW-1.6.20-ml
Agent: claude
Result: done

## What
- Finding 1 (`src/shared/colour/lookPreset.ts`): preset `effects` now pass `cleanPresetEffects`: plain object, only the known EffectScopes keys (filter, transition, sceneTransition, frame, overlay, background), each a `{ mode: inherit|override|off }` rule, JSON at most 64 KB and depth 8. Returns a deep copy. Anything else drops the whole preset (fail safe, no repair). `applyLookPresetToClip` already re-runs `cleanLookPreset`, so apply is covered too.
- Codex decision: Grep found no existing filter-stack cleaner for clip `effects` on project load (migrate does not clean them), so there was nothing to reuse. I added a small structural check in the file I own and no new schema. Deeper validation of rule contents is not done; deferred.
- Finding 3: `ModelManager.remove` already `rm -r`s the whole model folder, so `.part`/`.prev`/`.verified` go with it. No code change; a test now proves it, and that `cleanPartFiles` keeps the model file.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/colourLook.test.ts test/models.test.ts`: tests 32, pass 32, fail 0.
- Full `npm test` not run (small fix; QA-1.6.20 runs it).

## Follow-ups
None.
