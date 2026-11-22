# Task

Status: done
Id: REVIEW-1.7.2
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: IMG-contract, IMG-core, IMG-quick-edit, IMG-culling, IMG-sync-edits, IMG-metadata-privacy, IMG-keymaps, IMG-large-budget, UIREVIEW-IMG-core, UIREVIEW-IMG-quick-edit, UIREVIEW-IMG-culling, UIREVIEW-IMG-sync-edits, IMG-core-b, IMG-core-c, IMG-core-d, FIX-INTEG-image-merge, FIX-INTEG-imageStudio-main, IMG-graded-export-speed, FIX-UIREVIEW-IMG-all, FIX-IMG-strip-culling-harness
Owns: planning/reports/REVIEW-1.7.2.md; FIX-REVIEW-1.7.2-ml follow-up file only if needed (manager places)
Must-not-touch: stable checkout/data; publishing; queues except naming FIX Ids; weakening security/protected-media gates; GPL/Lensfun introduction
Tests: review every commit since previous release against this task set; security first; typecheck/tests only if filing tiny fixes
Patent: confirm no DRM bypass; no network AI without opt-in; no plaintext protected leaks

# Goal
Independent review of Image Studio core first slice: non-destructive stills; additive formats; opt-in-clear metadata privacy; no second pipeline; no GPL/Lensfun; decoy deny on image channels; large-image budgets honest; keymaps Mirage-authored only.

# Acceptance
- Critical/high findings fixed or FIX tasks filed before QA; medium capped per review-loop rule.
- Confirm originals never rewritten; protected encryption intact; nothing in exposed-commands.json.
- Confirm manager metadata rule (opt-in-clear) implemented, not silent strip.
- Report lists deferred layers/AI/Lensfun still dark (90-DEFERRED).

# Done when
REVIEW report committed; critical/high cleared or FIX Ids filed; Status readyâ†’done for this gate when acceptance met.

# Manager rules (1.7.2 Image Studio)
- Non-destructive edits; originals never modified; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Metadata privacy: stripping/redacting EXIF/GPS on export is opt-in-clear and tested; protected profiles never leak plaintext to disk.
- RAW/codec libraries: MIT/BSD/Apache only (LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision (defer).
- No network calls; AI features only on user opt-in with local models (downloads only on opt-in).
- Large-image budget: memory/time budgets with tests; no UI freezes on the main thread.
- UI follows approved mockups' design intent; on-screen test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels.

# Manager note (2026-11-22 08:24 UTC)
- R-release-1.7.1 removed from Depends: 1.7.1 is fully gated and only waits for the owner to close the app; 1.7.2 review/QA/prep may proceed. R-release-1.7.2 still runs after 1.7.1 publishes.
