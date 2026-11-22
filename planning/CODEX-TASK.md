# Task

Status: done
Id: REVIEW-1.7.3
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: IMG-creators-contract, IMG-masks, IMG-brushes, IMG-retouch, IMG-filters, IMG-merges, IMG-thumbnail, IMG-social-templates, UIREVIEW-IMG-masks, UIREVIEW-IMG-brushes, UIREVIEW-IMG-retouch, UIREVIEW-IMG-filters, UIREVIEW-IMG-merges, UIREVIEW-IMG-thumbnail, UIREVIEW-IMG-social-templates, FIX-INTEG-imageworkspace, FIX-INTEG-imageworkspace-2, FIX-UIREVIEW-IMG-creators
Owns: planning/reports/REVIEW-1.7.3.md; FIX-REVIEW-1.7.3-ml follow-up file only if needed (manager places)
Must-not-touch: stable checkout/data; publishing; queues except naming FIX Ids; weakening security/protected-media gates; GPL/Lensfun introduction; trademarked platform artwork
Tests: review every commit since previous release against this task set; security first; typecheck/tests only if filing tiny fixes
Patent: confirm no DRM bypass; no network AI without opt-in; no plaintext protected leaks; merge deps licence-clean

# Goal
Independent review of Image for creators first slice: non-destructive masks/brushes/retouch/filters; licence-clean merges; thumbnail/social templates without brand logos or network; no second pipeline; decoy deny; large-image budgets honest.

# Acceptance
- Critical/high findings fixed or FIX tasks filed before QA; medium capped per review-loop rule.
- Confirm originals never rewritten; protected encryption intact; nothing in exposed-commands.json.
- Confirm merge licence table + no Lensfun/GPL; templates bundled-only.
- Report lists deferred AI/warps/PSD/Lensfun still dark (90-DEFERRED).

# Done when
REVIEW report committed; critical/high cleared or FIX Ids filed; Status readyâ†’done for this gate when acceptance met.

# Manager rules (1.7.3 Image for creators)
- Non-destructive: originals never modified; edit stacks/masks/brush strokes stored as additive data; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Merges (HDR/panorama/focus stack): licence-clean only (MIT/BSD/Apache; LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision.
- Social templates / thumbnail maker: bundled licence-clean fonts/assets only; no brand logos or trademarked platform artwork; platform sizes as dated in-repo tables; no network calls (no template/asset downloads), no posting to platforms.
- AI-assisted retouch/selection only via local models on explicit user opt-in (downloads only on opt-in); no cloud inference.
- Large-image budget respected (memory/time budgets with tests; no main-thread freezes).
- UI follows the approved mockups' design intent; test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels; protected media never written as plaintext.
- Extend the 1.7.2 Image Studio â€” never fork a second image pipeline.

# Manager checks (HIGH if failing)
- Photo merge: destination path can never equal any source path (resolved + case-insensitive on Windows); protected stills refused or sealed; originals never modified.
- Masks/brushes/retouch/filters stored as additive edit-stack data; protected projects never write plaintext; decoy reaches no new image channel.
- Thumbnail/social: no platform logos/trademarked artwork, no upload/post buttons, no network.
- Thumbnail/social/merge/export: main accepts a renderer-supplied dest path ONLY if it was returned by the matching save dialog this session (token/allow-set), never equal to a source, never inside app data/profile/key folders.
