# Task

Status: done
Id: REVIEW-1.8.2
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: FIX-CF-conform-review, UIREVIEW-CF-conform-fix, IN-proxies-b, IN-proxies-c, IN-sync-b, FIX-IN-offload-review, UIREVIEW-IN-offload-fix, IX-contract, IN-offload, IN-sync, IN-proxies, CF-conform, IX-AAF-licence, IX-help-tutorials, UIREVIEW-IN-offload, UIREVIEW-CF-conform
Owns: planning/reports/REVIEW-1.8.2.md; FIX-REVIEW-1.8.2-ml follow-up file only if needed (manager places)
Must-not-touch: stable checkout/data; publishing; queues except naming FIX Ids; weakening security/protected-media/RT gates; claiming AAF done if deferred; claiming source-delete on eject
Tests: review every commit since previous release against this task set; security first; typecheck/tests only if filing tiny fixes
Patent: confirm no plaintext protected leaks; no GPL/OBS; decoy deny; RT never waits; AAF licence facts only

# Goal
Independent review of Pro ingest / interchange / conform first slice: offload never deletes source; ingest sync; source-bound proxies; offline-to-online conform; AAF adopt-or-defer honesty; help truthful; CE interchange not forked.

# Acceptance
- Critical/high fixed or FIX filed before QA; medium capped per review-loop rule.
- Confirm additive project fields only; AAF not advertised if deferred; slow-mo conform untouched as PF2-3.
- Report lists 90-DEFERRED items still out.

# Done when
REVIEW report committed; critical/high cleared or FIX Ids filed.

# Manager rules (1.8.2 Pro ingest / interchange / conform)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs; AAF only where licence allows.
- Offload/eject never deletes source media.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.2.
