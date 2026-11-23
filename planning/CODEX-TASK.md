## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (POST-conform)
Done: 1, 2, 3 (model + plan/apply + panel + held command; typecheck, dialogueConform 9/9, UI gate 128/0, commands+studioNav 42/0)
Next action: none; task done (help page is lane B POST-help-tutorials)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: POST-conform
Release: 1.8.9
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: POST-contract
Owns: src/shared/music/dialogueConform.ts (new); src/shared/music/model.ts (+ additive picture-change map fields only); src/renderer/src/components/music/DialogueConform*.tsx (new â€” **not** ConformDialog.tsx); src/shared/commands.ts dialogue-conform entries; test/dialogueConform*.test.ts; docs/spec/audio-post-dialogue-conform.md (implement against); docs/MAP.md if regenerated; planning/reports/POST-conform.md
Must-not-touch: src/renderer/src/components/ConformDialog.tsx; src/shared/ingest/conform.ts; CF-conform product behaviour (1.8.2 Library offlineâ†’online); ADR/Foley/SFX/delivery/spectral primary UI; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/<dialogueConform>.test.ts; ensure existing ingest-conform / CF-conform tests still pass; test/ui/qaUi.test.ts before finishing if UI shipped
Patent: record conform/time-stretch backend notes (must be proprietary-safe already reviewed)

# Goal
Ship **dialogue conforming after picture change**: preview plan + undoable apply using an additive source-version / picture-change map. Fold drafts 516012â€“516013 + queue-hold 5173/5174. **This is not CF-conform** (Library offlineâ†’online ingest from 1.8.2).

# Acceptance
- Preview shows planned moves/trims before apply; apply is undoable; sources never modified.
- Time-stretch/conform backend must already be a reviewed proprietary-safe path (no new GPL).
- Additive save/load; old projects without map byte-stable; unknown-field retention.
- Clear reject for unsupported picture-map formats (hostile depth â†’ 90-DEFERRED).
- UI distinct from ConformDialog; registry commands; shared components; all themes; qaUi if UI lands.
- Nothing in exposed-commands.json; protected media sealed.

# Done when
Targeted tests + CF-conform regression quote real output; typecheck green.

# Checkpoints
1. Audit POST-contract + CF-conform boundaries. Done when Owns prove disjoint from ConformDialog/ingest conform.
2. Implement plan + apply + UI. Done when fixtures pass and CF tests still green.
3. Typecheck + targeted + CF regression (+ qaUi if UI); commit.

# Manager rules (1.8.9 Audio post-production)
- Additive only; no GPL; never weaken CF-conform; protected plaintext forbidden.
- PREP version = next after 1.8.8 (ask manager if unclear); R Depends PREP + R-release-1.8.8.

# Manager decisions
- Merge conform-plan + conform-apply into one Id; explicitly Must-not-touch ConformDialog / ingest conform.

## Manager notes
- Apply must-fix items for this feature from planning/reports/POST-contract.md. Use shared ui components; run test/ui/qaUi.test.ts before finishing.
