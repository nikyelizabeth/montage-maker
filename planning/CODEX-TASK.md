# Task

Status: done
Id: UIREVIEW-IMG-retouch
Release: 1.7.3
Lane: B
Model: opus
Agents: cursor,claude,claude-opus
Size: medium
Overlap-ok: yes
Depends: IMG-retouch
Owns: planning/reports/UIREVIEW-IMG-retouch.md; follow-up FIX task file only if high/medium findings (manager places)
Must-not-touch: product code unless filing a FIX task; stable checkout/data; runner/release scripts; queues (except naming FIX Id in report)
Tests: none (read-only review); Read board/app PNGs per UIREVIEW-TEMPLATE
Patent: none
Common: planning/templates/UIREVIEW-TEMPLATE.md

# Goal
Independent UI review of Image Studio retouch tools (clone, heal, dodge/burn, blur/sharpen/smudge): tool switcher, cursor feedback, protected/error states.

# Acceptance
- Difference table + severity; PASS only with 0 critical/high; medium â†’ one FIX + re-review Ids.
- Reads real harness shots from IMG-retouch.
- Confirm face-aware/generative controls absent or dark; originals not overwritten; decoy deny.

# Done when
Report committed with difference table + verdict; FIX Ids named if needed.

# Manager rules (1.7.3 Image for creators)
- Non-destructive: originals never modified; edit stacks/masks/brush strokes stored as additive data; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Merges (HDR/panorama/focus stack): licence-clean only (MIT/BSD/Apache; LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision.
- Social templates / thumbnail maker: bundled licence-clean fonts/assets only; no brand logos or trademarked platform artwork; platform sizes as dated in-repo tables; no network calls (no template/asset downloads), no posting to platforms.
- AI-assisted retouch/selection only via local models on explicit user opt-in (downloads only on opt-in); no cloud inference.
- Large-image budget respected (memory/time budgets with tests; no main-thread freezes).
- UI follows the approved mockups' design intent; test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels; protected media never written as plaintext.
- Extend the 1.7.2 Image Studio â€” never fork a second image pipeline.
