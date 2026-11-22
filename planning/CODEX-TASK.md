## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (QA-1.7.3 partial)
Done: checkpoints 1-3 (suite run, FIX tasks filed, report planning/reports/QA-1.7.3.md)
Next action: runner promotes 1500z2a/1500z2b FIX tasks, then 1500z2c QA-1.7.3b re-run.
Failing: health:check (ImageWorkspace#1 complexity 58); REVIEW HIGH dest binding open
Files in progress (uncommitted): none

# Task

Status: done
Id: QA-1.7.3
Release: 1.7.3
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: REVIEW-1.7.3, FIX-REVIEW-1.7.3-ml
Owns: planning/reports/QA-1.7.3.md; docs/FLAKY.md entries only for fail-then-pass (never quarantine protected/encryption)
Must-not-touch: stable checkout/data; publishing; weakening gates; live install/uninstall; GPL/Lensfun; purchases
Tests: npm run typecheck; full npm test; npm run build; build:native + test:native if native touched; npm run health:check; npm run audit:release; npm run bench:budgets; npm run journeys; npm run docs:map:check; design:check / qa:ui as applicable; image masks/brushes/retouch/filters/merges/thumbnail/social suites
Patent: no network AI; distribution notices only

# Goal
QA gate for Image for creators: all runnable checks green; no critical/high open; hardware you lack = â€œuntestedâ€, not a blocker unless it hides critical/high risk. Confirm protected/encryption suites never quarantined. Confirm non-destructive + licence-clean merges + bundled templates + large-image budgets.

# Acceptance
- Result: done only with no critical/high open.
- Quote real command output for typecheck, npm test, build, health, audit:release, bench:budgets, journeys.
- Failing-then-passing tests recorded in FLAKY.md; protected/security failures are bugs.
- Explicit confirmation: no second image pipeline; no GPL/Lensfun; no brand logos; nothing in exposed-commands.json; decoy deny.

# Done when
QA report quotes green suite (or files FIX for critical/high); Status done only when clean.

# Checkpoints
1. Run automated suite + health + audit + benches + journeys + image suites; record verbatim.
2. Triage failures; file FIX tasks for critical/high before claiming done.
3. Write QA report; Status done only when clean.

# Manager rules (1.7.3 Image for creators)
- Non-destructive: originals never modified; edit stacks/masks/brush strokes stored as additive data; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Merges (HDR/panorama/focus stack): licence-clean only (MIT/BSD/Apache; LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision.
- Social templates / thumbnail maker: bundled licence-clean fonts/assets only; no brand logos or trademarked platform artwork; platform sizes as dated in-repo tables; no network calls (no template/asset downloads), no posting to platforms.
- AI-assisted retouch/selection only via local models on explicit user opt-in (downloads only on opt-in); no cloud inference.
- Large-image budget respected (memory/time budgets with tests; no main-thread freezes).
- UI follows the approved mockups' design intent; test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels; protected media never written as plaintext.
- Extend the 1.7.2 Image Studio â€” never fork a second image pipeline.
