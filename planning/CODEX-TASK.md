## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (POST-delivery pure modules)
Done: checkpoint 1; checkpoint 2 pure modules (postCueSheet.ts, dmeDelivery.ts + tests)
Next action: run planning/queue/2400a14b-POST-delivery-wiring.md (model field, UI, manifest write)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: POST-delivery
Release: 1.8.9
Lane: A
Model: sonnet
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: POST-contract
Owns: src/shared/music/postCueSheet.ts (new); src/shared/music/dmeDelivery.ts (new); src/shared/music/dmeRoles.ts (validate/extend only â€” never rebuild taxonomy); src/shared/audioRender.ts / src/main/audioRender.ts (delivery manifest hooks only); src/renderer/src/components/music/PostCueSheet*.tsx (new); src/renderer/src/components/music/DmeDelivery*.tsx and/or RenderMixDialog delivery extensions; src/shared/commands.ts delivery entries; test/postCueSheet*.test.ts test/dmeDelivery*.test.ts; docs/spec/audio-post-cue-sheets.md docs/spec/audio-post-dme-delivery.md (implement against); docs/MAP.md if regenerated; planning/reports/POST-delivery.md
Must-not-touch: ADR/Foley/SFX/conform/spectral primary UI; docs/help (lane B) except noting dme-stems already ships; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; CD cueSheet in cdMaster.ts (unrelated)
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/<cue-sheet|dmeDelivery|dmeRoles>.test.ts; existing dmeRoles/dmeStemsNative tests must stay green; test/ui/qaUi.test.ts before finishing if UI shipped
Patent: none expected

# Goal
Ship **post cue sheets** (data + export with formula-injection escaping) and **DME delivery** (manifest on top of shipped dmeRoles + stem render). Fold drafts 516014â€“516017 + queue-hold cue-sheet/DME files.

# Acceptance
- Cue sheet export: CSV/text with formula escaping (markers pattern); no invented legal certainty.
- DME delivery: validates role mapping via existing dmeRoles; writes stem set + manifest; does not rebuild role taxonomy or stem renderer.
- Additive project fields only; protected exports sealed; undoable where edits exist.
- UI reuses Export/RenderMix patterns; registry commands; all themes; qaUi if UI lands.
- Nothing in exposed-commands.json.
- Do not confuse with CD `cueSheet` in cdMaster.ts.

# Done when
Targeted + dmeRoles regression quote real output; typecheck green.

# Checkpoints
1. Audit dmeRoles + audioRender dme + POST-contract. Done when extend-not-rebuild plan named.
2. Implement cue-sheet data/export + DME manifest + UI. Done when fixtures pass.
3. Typecheck + targeted + dme regression (+ qaUi if UI); commit.

# Manager rules (1.8.9 Audio post-production)
- Additive only; reuse dmeRoles/stems; no GPL; protected plaintext forbidden.
- PREP version = next after 1.8.8 (ask manager if unclear); R Depends PREP + R-release-1.8.8.

# Manager decisions
- Merge cue-sheet-data + cue-sheet-export + DME-map + DME-delivery into one Id; shipped dme stem UI is prerequisite not greenfield.

## Manager notes
- Apply must-fix items for this feature from planning/reports/POST-contract.md. Use shared ui components; run test/ui/qaUi.test.ts before finishing.
