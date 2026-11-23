# AU-ai-music report
Agent: claude
Result: done (gate + hide path; generation deferred to 1.8.5b per the task's manager rule)

## What / why
- `src/shared/aiMusic/index.ts` (pure): deny-by-default licence gate `evaluateAiMusicLicence` (allow/hide + recorded reason: no-provider, missing-evidence, expired, copyleft, not-permissive, output-not-commercial, requires-purchase), `AiMusicProvenance` label type (source, licence, evidence, seed, prompt), `canStartAiMusicNetwork` (opt-in before any network/download; protected media needs per-use consent), `aiMusicFeatureVisible`.
- `AI_MUSIC_PROVIDERS` is empty: no model/service with dated official evidence of a permissive licence AND a commercial-output grant was recorded, and I did not invent one. So the feature is hidden; no panel was built, no network, no download, no keys touched.
- `planning/roadmap/DEFERRED-FEATURES.md`: new row with unblock condition.
- Follow-up: `planning/queue-hold/2200b2b-AU-ai-music-generation.md` (generation + label + undo + panel, starts when a provider manifest is verified).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/aiMusicGate.test.ts`: tests 5, pass 5, fail 0.
- `npm run typecheck`: clean.
- full `npm test`: tests 7320, pass 7308, fail 0 (rest skipped).
- `npm run build`: not run (no renderer/main code changed; shared pure module only).
- UI gate test set (rule 8): not run, no UI/command added.
- Harness paused (NO-APP-HARNESS); hidden state is by construction (no UI exists).

## Codex decisions
- Chose hide + split over guessing a provider: licence evidence cannot be fetched/verified here (no network lookups), so claiming one would be fabricated.
- docs/DEPENDENCIES.md untouched: nothing was added as a dependency.
- docs:map not regenerated (new shared module only, not wired anywhere); manager may regenerate.

## Not done
- Generation path, AI music panel, harness check, UIREVIEW (held file 2200b22 stays waiting; nothing visible to review).
- Entry-dirty planning/test baseline files left uncommitted.
