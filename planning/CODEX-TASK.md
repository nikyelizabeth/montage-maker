## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (QA-1.8.0 report)
Done: QA-1.8.0 checkpoints 1-3 (suite, triage, report); gate NOT clean
Next action: run queued FIX-QA-1.8.0-health, then re-run QA health check before PREP-1.8.0
Failing: npm run health:check — 4 complexity regressions (TextInspector, ModelDialog, Browser, applyTimelinePointerDrag)
Files in progress (uncommitted): none

# Task

Status: done
Id: QA-1.8.0
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: REVIEW-1.8.0, FIX-REVIEW-1.8.0-ml
Owns: planning/reports/QA-1.8.0.md; docs/FLAKY.md entries only for fail-then-pass (never quarantine protected/encryption/RT)
Must-not-touch: stable checkout/data; publishing; weakening gates; live install/uninstall; purchases; GPL
Tests: npm run typecheck; full npm test; npm run build; build:native + test:native if native touched; npm run health:check; npm run audit:release; npm run bench:budgets; npm run journeys; npm run docs:map:check; qa:ui as applicable; speed/jl/trim suites
Patent: distribution notices only

# Goal
QA gate for 1.8.0 Advanced timeline part 1: all runnable checks green; no critical/high open. Confirm ramp preview/export parity tests present; RT safety unchanged; shortcut editor regression absent.

# Acceptance
- Result: done only with no critical/high open.
- Quote real output for typecheck, npm test, build, health, audit:release, bench:budgets, journeys.
- Fail-then-pass â†’ FLAKY.md; protected/security failures are bugs.

# Done when
QA report quotes green suite (or FIX for critical/high); Status done only when clean.

# Checkpoints
1. Run automated suite + health + audit + benches + journeys; record verbatim.
2. Triage; file FIX for critical/high before claiming done.
3. Write QA report; Status done only when clean.

# Manager rules (1.8.0 Advanced timeline part 1)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.0.

## Manager notes
- TL-retime-render verified the ramp expression by evaluation only: run one real FFmpeg render of a ramp fixture and compare duration/frames against the model.
