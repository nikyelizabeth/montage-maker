# Task

Status: done
Id: REVIEW-1.8.5
Release: 1.8.5
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: AU-contract, AU-montage-core, AU-montage-UI, AU-mix-tools, AU-quantize, AU-creative-fx, AU-ai-music, AU-help-tutorials, UIREVIEW-AU-montage-UI, UIREVIEW-AU-mix-tools, UIREVIEW-AU-ai-music
Owns: planning/reports/REVIEW-1.8.5.md; small FIX commits only inside prior 2200* Owns if critical/high and in-scope
Must-not-touch: stable checkout/data; runner publish; queues; weakening security/RT tests; docs/automation/exposed-commands.json
Tests: review every commit since previous release against task files; security first; quote typecheck/test evidence already produced; do not invent passes
Patent: skim PATENT-CHECKLIST for amp/AI music notes

# Goal
Security-first review of the 1.8.5 Audio + Auto Montage activation pack: AI opt-in/keys, protected analysis, RT isolation, licence gate honesty, no GPL, no exposed-commands growth, UIREVIEW verdicts addressed.

# Acceptance
- Report lists commits reviewed, findings ranked, accepted/deferred.
- Result done only with no open critical/high (else FIX-REVIEW-1.8.5-ml queued before QA).
- Confirm convolution not re-broken; MIDI quantize not confused with audio quantize; AI music hidden if licence fails.

# Done when
REVIEW report committed; FIX follow-up named if needed.

# Manager rules (1.8.5 Audio + Auto Montage)
- Never weaken security/encryption/RT/protected/parity tests.
- PREP version = next after 1.8.4b (ask manager if unclear); R Depends PREP + R-release-1.8.4b.

## Manager rule (FIX-REVIEW file)
- Overrides Must-not-touch for this one file: if you find any medium (or higher) finding, write planning/queue/2200z1a-FIX-REVIEW-1.8.5-ml.md yourself (Status: ready, Lane: A, Depends: REVIEW-1.8.5, Owns/Goal naming each finding). If there are none, edit planning/queue/2200z2-QA-1.8.5.md and remove FIX-REVIEW-1.8.5-ml from its Depends line. Do one or the other before you finish, so QA never starts early.
