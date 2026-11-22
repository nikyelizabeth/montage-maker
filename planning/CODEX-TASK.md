## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (PREP-1.8.0)
Done: version bump 1.8.0, PREP report
Next action: runner R-release-1.8.0
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: PREP-1.8.0
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: FIX-QA-1.8.0-health, FIX-TL-freeze-reverse-review, UIREVIEW-TL-freeze-reverse-fix, QA-1.8.0
Owns: package.json; package-lock.json (version bump to **1.8.0** required); planning/reports/PREP-1.8.0.md; static installer/check notes only (version strings, notices, CODEC-LICENSING / DEPENDENCIES if remap deps changed)
Must-not-touch: stable checkout/data; live install/uninstall; publishing; queues; docs/automation/exposed-commands.json
Tests: static installer checks only; typecheck if docs/version touched; no live install
Patent: distribution notices only

# Goal
Prep milestone 1.8.0: **MUST bump package.json and package-lock.json version to 1.8.0 itself.** Static installer checks only (NO live install/uninstall). Confirm notices/DEPENDENCIES cover any new licence-clean deps; no GPL slipped in.

# Acceptance
- `package.json` / `package-lock.json` version field is **1.8.0** (not left at prior release).
- Static checklist complete in report; no live install by agents.
- QA-1.8.0 is Result: done with no critical/high open.

# Done when
Version bump committed; PREP report committed; static checks listed; ready for runner R-release.

# Manager rules (1.8.0 Advanced timeline part 1)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.0.

# Manager decisions
- Prep = static only **plus mandatory version bump to 1.8.0**.

## Manager notes
- QA-1.8.0 ran before FIX-TL-freeze-reverse-review (timeline badge + freeze layout). Confirm that FIX report shows a green full npm test; if not, run it here before prep.
- Bump package.json AND package-lock.json to 1.8.0.
