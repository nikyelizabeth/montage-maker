## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (IMG-brushes)
Done: cp1 cp2 cp3
Next action: none, task done (follow-up idea: save-current-brush preset button)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: IMG-brushes
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IMG-masks
Owns: Image Studio brush engine (size/hardness/opacity/flow/spacing; pen pressure via Pointer Events; smoothing; brush presets); stroke storage as additive data; help; tests; harness shots; symbols from contract ledger
Must-not-touch: stable checkout/data; runner/release scripts; queues; second pipeline; full custom brush-tip designer; GPL; purchases; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-brushes*.test.ts (create or map); protected encryption tests never quarantined
Patent: none

# Goal
Ship slim **IM-7 brush engine** for mask paint and retouch tools: size, hardness, opacity, flow, spacing, pen pressure, optional tilt if Pointer Events expose it, stroke smoothing, and Mirage-authored brush presets. Strokes are additive undoable data.

# Acceptance
- Brush params drive mask paint (and later retouch tools) consistently; presets save/load additively.
- Pressure works when hardware reports it; mouse fallback documented.
- No main-thread freezes on large canvases (budget tests).
- Help + shots (desktops 2/3/4); nothing in exposed-commands.json; decoy deny.
- Custom brush-tip designer stays deferred.

# Done when
Targeted tests quote real output; typecheck green; help/shots present.

# Checkpoints
1. Name brush param schema + storage; wire to mask paint. Done when ledger matches.
2. Implement engine + presets + pressure path. Done when tests quote real output.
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
- Slim IM-7 only; tip designer deferred.
