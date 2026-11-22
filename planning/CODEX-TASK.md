## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (REVIEW-1.7.4 report commit)
Done: REVIEW-1.7.4 (0 critical/high/medium, 1 low; report planning/reports/REVIEW-1.7.4.md)
Next action: QA-1.7.4 (full npm test, build, health:check, qa:ui, journeys).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: REVIEW-1.7.4
Release: 1.7.4
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: STAB-image-residue, STAB-live-residue, STAB-documents-residue, STAB-capture-residue, STAB-music-daw-polish, STAB-qa-ui-determinism, STAB-flaky-native-journeys, STAB-health-complexity, STAB-crosscut-recovery-help, STAB-runner-integ-retry, UIREVIEW-STAB-image, UIREVIEW-STAB-live, UIREVIEW-STAB-documents, UIREVIEW-STAB-music-daw, STAB-health-complexity-c
Owns: planning/reports/REVIEW-1.7.4.md; FIX-REVIEW-1.7.4-ml follow-up file only if needed (manager places)
Must-not-touch: stable checkout/data; publishing; queues except naming FIX Ids; weakening security/protected-media/health/qa:ui gates; applying runner patch without manager
Tests: review every commit since previous release against this task set; security first; typecheck/tests only if filing tiny fixes
Patent: confirm no new network surfaces; no plaintext protected leaks; no baseline weakenings; runner proposal does not auto-publish

# Goal
Independent review of **1.7.4 Stabilization**: no new features snuck in; residue/polish/flaky/health/qa:ui/recovery/help/runner-proposal only; gates intact.

# Acceptance
- Critical/high findings fixed or FIX tasks filed before QA; medium capped per review-loop rule.
- Confirm SW-4/SW-6 and other 90-DEFERRED items were not implemented as features.
- Confirm no quarantine of protected/security/recovery tests; no unexplained baseline mass-refresh.
- Runner proposal is proposal-only unless a separate manager-approved apply landed.

# Done when
REVIEW report committed; critical/high cleared or FIX Ids filed; Status done when acceptance met.

# Manager rules (1.7.4 Stabilization)
- No new features, no new dependencies, no data-format changes (unless additive fix), no network calls.
- Real hardware checks only when planning/OWNER-PRESENT exists dated today; agents never create OWNER-PRESENT or QUIET.
- Test windows on desktops 2/3/4 only; nothing added to docs/automation/exposed-commands.json; decoy must not reach new channels.
- Do not weaken gates/baselines (health, qa:ui, decoy cap, no-plaintext tests).
- PREP task MUST bump package.json/package-lock.json to 1.7.4.
