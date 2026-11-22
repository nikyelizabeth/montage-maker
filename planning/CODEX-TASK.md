## STATE (updated 2026-11-22 by claude)
Last commit: see git log (IMG-filters)
Done: cp1 inventory, cp2 filters + UI, cp3 help/shots/tests
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: IMG-filters
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IMG-creators-contract
Owns: VOR-backed Image Studio filter set (G9-IMG-1: blur, sharpen, noise, distort, render families); non-destructive filter stack entries; help; tests; harness shots; symbols from contract ledger
Must-not-touch: stable checkout/data; runner/release scripts; queues; second effects pipeline; GPL filter libs; purchases; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-filters*.test.ts (create or map); VOR/parity tests as applicable; protected encryption never quarantined
Patent: none

# Goal
Ship **G9-IMG-1 full filter set** for stills: blur, sharpen, noise, distort, render â€” registered in VOR, applied as additive edit-stack filters reusable with Image Studio (and compatible with existing colour/effects foundations). Extend â€” never fork a second effects system.

# Acceptance
- Filters listed in Image Studio; params typed; undoable; save/reopen round-trip.
- Preview/export agreement for deterministic stills within documented tolerance.
- Large-image budgets held; protected caches encrypted.
- Help + shots (desktops 2/3/4); nothing in exposed-commands.json; decoy deny.

# Done when
Targeted tests quote real output; typecheck green; help/shots present.

# Checkpoints
1. Inventory VOR ops vs G9-IMG-1 families; name gaps. Done when ledger matches.
2. Implement missing filters + Image Studio UI wiring. Done when tests quote real output.
3. Help/shots + typecheck + targeted.

# Manager rules (1.7.3 Image for creators)
- Non-destructive: originals never modified; edit stacks/masks/brush strokes stored as additive data; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Merges (HDR/panorama/focus stack): licence-clean only (MIT/BSD/Apache; LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision.
- Social templates / thumbnail maker: bundled licence-clean fonts/assets only; no brand logos or trademarked platform artwork; platform sizes as dated in-repo tables; no network calls (no template/asset downloads), no posting to platforms.
- AI-assisted retouch/selection only via local models on explicit user opt-in (downloads only on opt-in); no cloud inference.
- Large-image budget respected (memory/time budgets with tests; no main-thread freezes).
- UI follows the approved mockups' design intent; test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels; protected media never written as plaintext.
- Extend the 1.7.2 Image Studio â€” never fork a second image pipeline.

# Manager decisions
- Filters extend VOR; no duplicate filter engine.
- 16/32-bit HDR filter paths stay deferred (G9-IMG-2).
