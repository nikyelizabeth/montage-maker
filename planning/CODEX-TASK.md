# Task

Status: done
Id: QA-1.7.1
Release: 1.7.1
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: REVIEW-1.7.1, FIX-REVIEW-1.7.1-ml
Owns: planning/reports/QA-1.7.1.md; docs/FLAKY.md entries only for fail-then-pass (never quarantine protected/recording/credential)
Must-not-touch: stable checkout/data; publishing; weakening gates; live install/uninstall; OBS/libobs; purchases; OWNER-PRESENT; QUIET
Tests: npm run typecheck; full npm test; npm run build; build:native + test:native if native touched; npm run health:check; npm run audit:release; npm run bench:budgets; npm run journeys; npm run docs:map:check; design:check / qa:ui as applicable; loopback RTMP harness; hw.ps1 for Owner-present items only
Patent: AÃ¢â‚¬â€œE; no default endpoints

# Goal
QA gate for Live broadcasting: all runnable checks green; no critical/high open; hardware/platforms you lack = Ã¢â‚¬Å“untestedÃ¢â‚¬Â, not a blocker unless it hides critical/high risk. Confirm privacy/recording/credential suites never quarantined. Confirm Go Live + loopback paths; real platform streaming not required if OWNER-PRESENT absent.

# Acceptance
- Result: done only with no critical/high open.
- Quote real command output for typecheck, npm test, build, health, audit:release, bench:budgets, journeys.
- Failing-then-passing tests recorded in FLAKY.md; protected/security/recording/credential failures are bugs.
- Loopback RTMP CI paths exercised; BC-HW-owner real matrix not required for this gate if still held.
- Explicit confirmation: no default endpoints; keys not in logs/projects; no libobs.

# Done when
QA report quotes green suite (or files FIX for critical/high); Status done only when clean.

# Checkpoints
1. Run automated suite + health + audit + benches + journeys + loopback harness; record verbatim.
2. Triage failures; file FIX tasks for critical/high before claiming done.
3. Write QA report; Status done only when clean.

# Manager rules (1.7.1 broadcasting)
- Network traffic ONLY after explicit user Go Live, to a destination the user typed; no default endpoints; no telemetry.
- Stream keys/tokens only in secure OS storage (main); never logged, never in project files, argv, or diagnostics plaintext.
- No OBS/libobs embedding. OBS import = parse user-exported scene-collection JSON only (no OBS binaries/plugins).
- RTMP/RTMPS via existing FFmpeg path or licence-clean (MIT/BSD/Apache; LGPL dynamic only) library; no GPL/AGPL; no purchases; no paid services; no AWS/hosting/CDN.
- Platform chat/alerts only via userÃ¢â‚¬â„¢s own account + OAuth they start; platforms needing app registration/secrets/paid tier Ã¢â€ â€™ 90-DEFERRED (keep interface).
- Stay dark behind `liveStudio`; always-visible recording/live indicator + one-click Stop + distinct LIVE/on-air indicator; privacy curtain applies to broadcast output.
- CI: null-device / local loopback RTMP test server only. Real platform streaming evidence only when `planning/OWNER-PRESENT` exists dated today. Agents never create OWNER-PRESENT or QUIET.
- Nothing added to docs/automation/exposed-commands.json.


## Runner 2026-11-21T20:38:17: held â€” agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

