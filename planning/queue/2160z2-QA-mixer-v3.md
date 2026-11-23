# Task

Status: ready
Kind: qa
Id: QA-mixer-v3
Release: mixer-v3
Lane: A
Model: sonnet
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: REVIEW-mixer-v3
Owns: planning/reports/QA-mixer-v3.md; docs/FLAKY.md only for flaky triage notes; small FIX commits if critical/high found in scope
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); publishing; quarantining security/encryption/protected-media/recovery/parity tests

Tests: npm run typecheck; full npm test; npm run build; build:native + test:native if audio touched; npm run health:check; npm run audit:release / bench:budgets if exist; harness mixer-v3 checks via planning/hw.ps1; qa:ui PR matrix per release policy

# Goal
QA gate for mixer-v3 Phase 1. Result done ONLY with no critical/high open. Hardware lacking = untested, not blocker unless it hides critical/high.

# Acceptance
- Report lists every command with real counts/failures; flaky recorded in FLAKY.md.
- Top-30 Phase 1 covered or explicit gap with severity.
- No unresolved critical/high data-loss, security, rendering, recording-loss, plugin-security.

# Done when
QA report committed; Status done only if green on critical/high.

## Clip content must stay visible (owner 2026-11-23 02:52: "I like how on the video editor you can see what is in clips and on music you can see the track waveform"):
- video clips keep their filmstrip thumbnails;
- audio clips keep their waveforms (readable at every track height, scaled with zoom);
- MIDI clips keep their note previews;
- drum clips keep their step/hit previews.
A mockup that draws clips as plain colour bars is a simplification and does not change this. Never remove or hide thumbnails/waveforms. New colours and badges sit ON TOP of the content, and track colour only tints the clip header/edge.
