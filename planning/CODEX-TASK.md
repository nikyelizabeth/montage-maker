# Task

Status: done
Id: QA-1.7.4
Release: 1.7.4
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: REVIEW-1.7.4, FIX-REVIEW-1.7.4-ml
Owns: planning/reports/QA-1.7.4.md; docs/FLAKY.md entries only for fail-then-pass (never quarantine protected/encryption)
Must-not-touch: stable checkout/data; publishing; weakening gates; live install/uninstall; purchases
Tests: npm run typecheck; full npm test; npm run build; build:native + test:native if native touched; npm run health:check; npm run audit:release; npm run bench:budgets; npm run journeys; npm run docs:map:check; design:check / qa:ui PR matrix as applicable
Patent: distribution notices only

# Goal
QA gate for Stabilization 1.7.4: all runnable checks green; no critical/high open; hardware you lack = â€œuntestedâ€, not a blocker unless it hides critical/high risk. Confirm no new features; confirm gates/baselines not weakened.

# Acceptance
- Result: done only with no critical/high open.
- Quote real command output for typecheck, npm test, build, health, audit:release, bench:budgets, journeys, qa:ui.
- Failing-then-passing tests recorded in FLAKY.md; protected/security failures are bugs.
- Explicit confirmation: no SW-4/SW-6 feature landings; no exposed-commands.json growth; decoy deny; baselines not mass-weakened.

# Done when
QA report quotes green suite (or files FIX for critical/high); Status done only when clean.

# Checkpoints
1. Run automated suite + health + audit + benches + journeys + qa:ui; record verbatim.
2. Triage failures; file FIX tasks for critical/high before claiming done.
3. Write QA report; Status done only when clean.

# Manager rules (1.7.4 Stabilization)
- No new features, no new dependencies, no data-format changes (unless additive fix), no network calls.
- Real hardware checks only when planning/OWNER-PRESENT exists dated today; agents never create OWNER-PRESENT or QUIET.
- Test windows on desktops 2/3/4 only; nothing added to docs/automation/exposed-commands.json; decoy must not reach new channels.
- Do not weaken gates/baselines (health, qa:ui, decoy cap, no-plaintext tests).
- PREP task MUST bump package.json/package-lock.json to 1.7.4.
