## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (IMG-retouch)
Done: checkpoints 1-3 (ledger, engine + tests, UI + help + shot)
Next action: none; task done (follow-up polish: Retouch tab label touches the panel edge at 1366x768)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: IMG-retouch
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IMG-masks, IMG-brushes
Owns: Image Studio retouch tools (clone, heal/spot heal, dodge/burn, blur/sharpen/smudge) as non-destructive ops on the edit stack; help; tests; harness shots; symbols from contract ledger
Must-not-touch: stable checkout/data; runner/release scripts; queues; second pipeline; face-aware AI / generative fill; GPL; cloud inference; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-retouch*.test.ts (create or map); protected encryption tests never quarantined
Patent: none

# Goal
Ship **IS-2 retouch core**: clone, heal/spot heal, dodge/burn, blur/sharpen/smudge using the brush engine and masks. Ops are reversible additive edit-stack entries; originals never overwritten.

# Acceptance
- Each tool undoable; preview matches export for deterministic stills within documented tolerance.
- Protected media: retouch caches encrypted; never plaintext shared cache.
- Face-aware / liquify depth / generative removal stay deferred (or dark) unless contract named a slim local opt-in â€” default = deferred.
- Help + shots (desktops 2/3/4); large-image budgets held; nothing in exposed-commands.json.

# Done when
Targeted tests quote real output; typecheck green; help/shots present.

# Checkpoints
1. Map tools to VOR/edit-stack ops; name tests/fixtures. Done when ledger matches.
2. Implement clone/heal/dodge/burn/blur/sharpen/smudge. Done when tests quote real output.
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
- IM-5 liquify/face-aware depth deferred (90-DEFERRED); map â€œretouchâ€ satisfied by IS-2 tool set.
- IM-6 warps deferred.
