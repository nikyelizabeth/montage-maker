# AI-routing
Agent: claude
Result: partial
Date: 2026-11-23

## Journey status
No creator journey stage changed (pure policy layer only, not yet wired to any screen).

## What / why
Checkpoints 1-2 (policy half). New `src/shared/assistant/routing.ts`: validated per-task route table (`validateRouteTable`, `setRoute`, `acceptReview`) and `resolveRoute` that extends the shipped `CloudProviderRegistry.requireCapability`. No second registry or cloud client, no IPC, no network.
- Table stores task id, prefer (local|cloud|auto), provider id, model id only; keys and prompt text are dropped on validation.
- songwriting, practice, continuity and morph-cut are `localOnly`: a cloud preference is rejected on validation and refused at resolve.
- Refusals never fail over: no-provider, unknown-provider, unsupported-capability, protected-content, unknown-task. `allowsProtected` refuses cloud (fail closed), local still works.
- `needsReview` is true until `acceptReview`; it is additive and never replaces `CloudClient` per-send consent.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/aiRouting.test.ts test/cloud.test.ts`: tests 29, pass 29, fail 0.
`npm run typecheck`: clean.
Not run: qaUi (no UI changed), full npm test and build (not the last commit of the stage). Harness paused.

## Not done (follow-up 2450a10b-AI-routing-ui)
- Persistence of the table in the prefs store (additive optional field, unknown fields preserved).
- UI under the existing AI provider settings (`OnlineAssistantSettings.tsx`): per-task route rows, local-only / cloud opt-in labels, first-use cost/privacy review dialog. Must follow the usability checklist and qaUi.
- Registry command for routing prefs (held AI category) and `CloudClient` call-site using `resolveRoute`.
- MAP regeneration.

## Decisions
- `assistant-chat` is the only cloud-capable task today (L7 is text-only); capability requirements per task are empty and extendable in `CAPS_REQUIRED`.
- `auto` with no provider stays local rather than guessing.

## Patent
Routing notes only: pure policy over existing provider capabilities; no new algorithmic claim.
