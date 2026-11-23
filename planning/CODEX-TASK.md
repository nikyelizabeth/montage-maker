# Task

Status: done
Id: PREP-1.8.2
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: R-release-1.8.1, QA-1.8.2
Owns: package.json; package-lock.json (version bump to **1.8.2** required); planning/reports/PREP-1.8.2.md; static installer/check notes only (version strings, notices, CODEC-LICENSING / DEPENDENCIES if ingest/AAF deps changed)
Must-not-touch: stable checkout/data; live install/uninstall; publishing; queues; docs/automation/exposed-commands.json
Tests: static installer checks only; typecheck if docs/version touched; no live install
Patent: distribution notices only

# Goal
Prep milestone 1.8.2: **MUST bump package.json and package-lock.json version to 1.8.2 itself.** Static installer checks only (NO live install/uninstall). Confirm notices/DEPENDENCIES cover any new licence-clean deps; no GPL/OBS/AAF-if-deferred slipped into advertised features.

# Acceptance
- `package.json` / `package-lock.json` version field is **1.8.2** (not left at prior release).
- Static checklist complete in report; no live install by agents.
- QA-1.8.2 is Result: done with no critical/high open.

# Done when
Version bump committed; PREP report committed; static checks listed; ready for runner R-release.

# Manager rules (1.8.2 Pro ingest / interchange / conform)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs; AAF only where licence allows.
- Offload/eject never deletes source media.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.2.

# Manager decisions
- Prep = static only **plus mandatory version bump to 1.8.2**.

## Manager notes
- Depends on the previous release so develop's version is never bumped past a release that has not published yet (release-auto reads the version from develop).
