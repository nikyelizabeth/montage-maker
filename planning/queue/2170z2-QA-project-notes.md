# Task

Status: ready
Kind: qa
Id: QA-project-notes
Release: project-notes
Lane: A
Model: sonnet
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: REVIEW-project-notes
Owns: planning/reports/QA-project-notes.md; docs/FLAKY.md only for flaky triage; small FIX if critical/high in scope
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); publishing; quarantining security tests

Tests: npm run typecheck; full npm test; npm run build; health:check; harness notes checks via planning/hw.ps1; qa:ui PR matrix per policy

# Goal
QA gate for project-notes. Done ONLY with no critical/high open.

# Done when
QA report committed; green on critical/high.
