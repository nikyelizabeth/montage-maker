# Task

Status: done
Id: QA-1.8.6
Release: 1.8.6
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: REVIEW-1.8.6
Owns: planning/reports/QA-1.8.6.md; docs/FLAKY.md only for real flakes; docs/HEALTH.md notes if health:check exists
Must-not-touch: product features outside fixing QA blockers already owned by 2250*; stable checkout/data; publish; queues
Tests: npm run typecheck; full npm test; npm run build; npm run build:native + npm run test:native via planning/hw.ps1 when audio native touched; npm run health:check if present; relevant Live harness checks; real streaming/Stream Deck/lights only with OWNER-PRESENT dated today (else mark untested)
Patent: distribution/QA notes only

# Goal
QA gate for 1.8.6: prove Live captions, auto-switch, graphics, soundboard/pads/lights, guests, instant-replay adapter behave; no critical/high open; J2/J7 stages that became possible pass (behind flag honesty).

# Acceptance
- Result done ONLY with no critical/high open.
- Hardware lacking = â€œuntestedâ€, not blocker unless it hides critical/high risk.
- Quote real command output; never fabricate passes.
- Confirm Go Live rules, opt-in, CaptureRing-only replay, dark flag.

# Done when
QA report committed with evidence table.

# Manager rules (1.8.6 Live Studio pro)
- Never quarantine security/encryption/RT/protected/recording/parity tests.
- PREP version = next after 1.8.5 (ask manager if unclear); R Depends PREP + R-release-1.8.5.
- Real-device only OWNER-PRESENT.
