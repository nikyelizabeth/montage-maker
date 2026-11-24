# Task

Status: done
Id: REVIEW-1.8.6
Release: 1.8.6
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: LP-contract, LP-captions, LP-auto-switch, LP-graphics, LP-soundboard-pads, LP-guests, LP-replay, LP-help-tutorials, UIREVIEW-LP-captions, UIREVIEW-LP-auto-switch, UIREVIEW-LP-graphics, UIREVIEW-LP-soundboard-pads, UIREVIEW-LP-guests, FIX-LP-captions-review, UIREVIEW-LP-captions-b, FIX-laneb-crlf-amp-test, FIX-LP-auto-switch-review, UIREVIEW-LP-auto-switch-b
Owns: planning/reports/REVIEW-1.8.6.md; small FIX commits only inside prior 2250* Owns if critical/high and in-scope
Must-not-touch: stable checkout/data; runner publish; queues; weakening security/RT/recording tests; docs/automation/exposed-commands.json; OBS/libobs
Tests: review every commit since previous release against task files; security first; quote typecheck/test evidence already produced; do not invent passes
Patent: skim PATENT-CHECKLIST for STT/WebRTC/HID notes

# Goal
Security-first review of the 1.8.6 Live Studio pro activation pack: Go Live key sealing, caption opt-in, guest start/Stop, CaptureRing-only replay, no second engine, no GPL/OBS, no exposed-commands growth, UIREVIEW verdicts addressed, Live still dark behind `liveStudio`.

# Acceptance
- Report lists commits reviewed, findings ranked, accepted/deferred.
- Result done only with no open critical/high (else FIX-REVIEW-1.8.6-ml queued before QA).
- Confirm no second replay ring; stream keys never in projects/logs; decoy unchanged.

# Done when
REVIEW report committed; FIX follow-up named if needed.

# Manager rules (1.8.6 Live Studio pro)
- Never weaken security/encryption/RT/protected/recording/parity tests.
- PREP version = next after 1.8.5 (ask manager if unclear); R Depends PREP + R-release-1.8.5.

## Manager rule (FIX-REVIEW file)
- Overrides Must-not-touch for this one file: if you find any medium (or higher) finding, write planning/queue/2250z1a-FIX-REVIEW-1.8.6-ml.md yourself (Status: ready, Lane: A, Depends: REVIEW-1.8.6, Owns/Goal naming each finding). If there are none, edit planning/queue/2250z2-QA-1.8.6.md and remove FIX-REVIEW-1.8.6-ml from its Depends line. Do one or the other before you finish, so QA never starts early.
