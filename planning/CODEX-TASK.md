# Task

Status: done
Id: PREP-1.8.6
Release: 1.8.6
Lane: A
Model: sonnet
Agents: claude,cursor
Size: small
Overlap-ok: yes
Depends: R-release-1.8.5, QA-1.8.6, R-release-project-notes
Owns: package.json; package-lock.json (**MUST bump** to the version that is next after whatever 1.8.5 ships as â€” if unclear, ask the manager in the PREP report before bumping); planning/reports/PREP-1.8.6.md; static installer/check notes only (version strings, notices, DEPENDENCIES if any new deps)
Must-not-touch: stable checkout/data; live install/uninstall; publishing; queues; docs/automation/exposed-commands.json; inventing a semver when 1.8.5 outcome is unclear; turning on `liveStudio` in packaged apps without owner OK
Tests: static installer checks only; typecheck if docs/version touched; no live install
Patent: distribution notices only

# Goal
Prep milestone **1.8.6**. **MUST bump package.json and package-lock.json** to the version next after whatever 1.8.5 ships as. If that string is unclear, **ask the manager in the PREP report** before bumping. Static installer checks only (NO live install/uninstall). Confirm no GPL/OBS/paid-guest-relay features advertised; PQ-8 notes if refresh ran at activation; Live still labelled in-development unless owner exit exists.

# Acceptance
- Version field matches the chosen 1.8.6-line string (manager-confirmed if unclear).
- Static checklist complete in report; no live install by agents.
- QA-1.8.6 is Result: done with no critical/high open.
- Report notes guests/captions/SDK licence outcomes (shipped vs hidden).

# Done when
Version bump committed; PREP report committed; static checks listed; ready for runner R-release.

# Manager rules (1.8.6 Live Studio pro)
- Additive only; protected plaintext forbidden; no GPL/OBS/paid claims for deferred items.
- Nothing in exposed-commands.json.
- PREP must bump both package.json and package-lock.json; ask manager if version unclear.

# Manager decisions
- Prep = static only **plus mandatory version bump** (ask manager if 1.8.5 version string ambiguous).
- Fold PQ8/debt notes into PREP report; not separate feature tasks.

## Manager decision (runner version, 2026-11-22)
- Map row 1.8.6 ships with runner version **1.8.7** (1.8.4b had no free semver slot, so 3D = 1.8.5 and every later row moved up by one). Bump package.json AND package-lock.json to 1.8.7. The task Ids (PREP-1.8.6, R-release-1.8.6) stay as they are.

# Manager 2026-11-23 (owner release order)
Owner order is Mixer V3 (1.8.7), Notes (1.8.8), then this Live Studio pro row. This row ships as 1.8.9: bump to 1.8.9. This supersedes the 1.8.7 line above.
