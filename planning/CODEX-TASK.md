## STATE (updated 2026-11-21 by claude)
Last commit: see git log (REVIEW-1.6.23 preload single capture bridge fix)
Done: manager checks 1-5 reviewed; check 4 fixed; report planning/reports/REVIEW-1.6.23.md
Next action: manager places FIX-REVIEW-1.6.23-ml (schedule fire with no mounted editor UI; preload single-bridge test), then QA.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: REVIEW-1.6.23
Release: 1.6.23
Lane: A
Model: sonnet
Agents: claude
Size: large
Depends: CAP-contract, CAP-record-core, CAP-audio-tracks, CAP-markers-replay, CAP-profiles, CAP-schedule, CAP-game, CAP-trim-parity-budget, UIREVIEW-CAP-record-core, UIREVIEW-CAP-profiles, UIREVIEW-CAP-schedule, R-release-1.6.22, CAP-record-ui, CAP-record-ui-shots, CAP-markers-ui, FIX-UIREVIEW-CAP-record-core, UIREVIEW-CAP-record-core-fix, FIX-UIREVIEW-CAP-profiles, FIX-UIREVIEW-CAP-schedule
Owns: planning/reports/REVIEW-1.6.23.md; FIX-REVIEW-1.6.23-ml follow-up file only if needed (manager places)
Must-not-touch: stable checkout/data; publishing; queues except naming FIX Ids; weakening security/recording-safety gates
Tests: review every commit since previous release against this task set; security first; typecheck/tests only if filing tiny fixes
Patent: confirm Aâ€“E user-initiated only; no DRM/anti-cheat bypass

# Goal
Independent review of Capture engine core first slice: privacy (explicit start, indicator, no protected leakage), recording safety/recovery, no libobs/GPL, P-replay reuse without duplication, OS-API-only game capture, scheduled recording not silent.

# Acceptance
- Critical/high findings fixed or FIX tasks filed before QA; medium capped per review-loop rule.
- Confirm null-device CI paths exist; Owner-present real-device not faked.
- Report lists deferred items still dark (90-DEFERRED).

## Manager checks (2026-11-21 14:47 UTC)
HIGH if any fails: (1) a scheduled/interval capture shows the recording indicator and an immediate Stop the moment it fires; (2) arming requires a user action and can be cancelled with no capture left behind; (3) with the capture dev flag off, every capture:* IPC rejects; (4) src/preload/index.ts has exactly one `capture` bridge after the lane-b merge; (5) no capture/record/documents command is in docs/automation/exposed-commands.json.
