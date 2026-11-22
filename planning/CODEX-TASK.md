# Task

Status: done
Id: QA-1.7.2
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: REVIEW-1.7.2, FIX-REVIEW-1.7.2-ml
Owns: planning/reports/QA-1.7.2.md; docs/FLAKY.md entries only for fail-then-pass (never quarantine protected/encryption)
Must-not-touch: stable checkout/data; publishing; weakening gates; live install/uninstall; GPL/Lensfun; purchases
Tests: npm run typecheck; full npm test; npm run build; build:native + test:native if native touched; npm run health:check; npm run audit:release; npm run bench:budgets; npm run journeys; npm run docs:map:check; design:check / qa:ui as applicable; image large-budget + metadata-privacy suites
Patent: no network AI; distribution notices only

# Goal
QA gate for Image Studio core: all runnable checks green; no critical/high open; hardware you lack = â€œuntestedâ€, not a blocker unless it hides critical/high risk. Confirm protected/encryption suites never quarantined. Confirm non-destructive + opt-in-clear metadata + large-image budgets.

# Acceptance
- Result: done only with no critical/high open.
- Quote real command output for typecheck, npm test, build, health, audit:release, bench:budgets, journeys.
- Failing-then-passing tests recorded in FLAKY.md; protected/security failures are bugs.
- Explicit confirmation: no second image pipeline; no GPL/Lensfun; nothing in exposed-commands.json; decoy deny.

# Done when
QA report quotes green suite (or files FIX for critical/high); Status done only when clean.

# Checkpoints
1. Run automated suite + health + audit + benches + journeys + image suites; record verbatim.
2. Triage failures; file FIX tasks for critical/high before claiming done.
3. Write QA report; Status done only when clean.

# Manager rules (1.7.2 Image Studio)
- Non-destructive edits; originals never modified; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Metadata privacy: stripping/redacting EXIF/GPS on export is opt-in-clear and tested; protected profiles never leak plaintext to disk.
- RAW/codec libraries: MIT/BSD/Apache only (LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision (defer).
- No network calls; AI features only on user opt-in with local models (downloads only on opt-in).
- Large-image budget: memory/time budgets with tests; no UI freezes on the main thread.
- UI follows approved mockups' design intent; on-screen test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels.
