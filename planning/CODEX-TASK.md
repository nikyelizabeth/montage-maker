## STATE (updated 2026-11-22 by Claude)
Last commit: 997e8aebc IMG-masks cp2 (final cp3 commit follows: UI Local tab, help, harness, MAP)
Done: cp1 (ledger audit), cp2 (core + pipeline + 7 tests), cp3 (Local tab UI, help masks.md, harness image-masks-ui.mjs 12/12 PASS, npm test 6884 pass 0 fail, health:check OK, MAP regenerated)
Next action: none for IMG-masks; manager promotes 1500b20-UIREVIEW-IMG-masks then IMG-brushes (brush engine can reuse PaintStroke/rasterizePaint).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: IMG-masks
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IMG-creators-contract
Owns: Image Studio selection + mask paint + local adjustment masks (brush / linear / radial) reusing 1.6.22 shared layer/mask contracts; additive edit-stack mask data; help docs/help/image/*; tests; harness shots; symbols from IMG-creators-contract ledger
Must-not-touch: stable checkout/data; runner/release scripts; queues; second image pipeline; AI subject/sky masks; GPL; Lensfun; purchases; docs/automation/exposed-commands.json; decoy allowlists opening new image channels
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-masks*.test.ts (create or map); protected-path / encryption tests never quarantined; full npm test + build before final if last A feature
Patent: none

# Goal
Ship **masks** for Image Studio: marquee/ellipse + lasso/polygon selections; add/subtract/intersect/invert; feather/refine; mask paint; local adjustment masks (brush, linear-gradient, radial). Store as additive non-destructive data. Reuse shared layer/mask code from 1.6.22 â€” never fork.

# Acceptance
- Selections and masks round-trip save/reopen; originals never modified.
- Protected profiles encrypt mask/edit-stack blobs; decoy denied.
- AI auto-masks stay dark/deferred.
- Help + harness shots (desktops 2/3/4); large-image budgets respected (no main-thread freezes).
- Nothing in exposed-commands.json.

# Done when
Targeted tests quote real output; typecheck green; help/shots present; flag-off leaves new mask UI dark.

# Checkpoints
1. Audit contract ledger + 1.6.22 mask APIs; name Owns/tests. Done when no verified work repeated.
2. Implement selection + mask paint + local adjustment masks. Done when tests quote real output.
3. Help/shots + typecheck + targeted (+ full test/build if final A commit of stage).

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
- AI masks deferred (90-DEFERRED).
- Still mask â‰  video mask; no temporal video mask tracking in this Id.
