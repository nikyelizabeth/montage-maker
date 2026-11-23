# Task

Status: done
Id: PREP-1.8.4
Release: 1.8.4
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: R-release-1.8.3, QA-1.8.4
Owns: package.json; package-lock.json (version bump to **1.8.4** required); planning/reports/PREP-1.8.4.md; static installer/check notes only (version strings, notices, DEPENDENCIES if any new deps â€” none expected)
Must-not-touch: stable checkout/data; live install/uninstall; publishing; queues; docs/automation/exposed-commands.json
Tests: static installer checks only; typecheck if docs/version touched; no live install
Patent: distribution notices only

# Goal
Prep milestone 1.8.4: **MUST bump package.json and package-lock.json version to 1.8.4 itself.** Static installer checks only (NO live install/uninstall). Confirm no GPL/paid/network features advertised if deferred; PQ-8 notes if refresh ran at activation.

# Acceptance
- `package.json` / `package-lock.json` version field is **1.8.4** (not left at prior release).
- Static checklist complete in report; no live install by agents.
- QA-1.8.4 is Result: done with no critical/high open.

# Done when
Version bump committed; PREP report committed; static checks listed; ready for runner R-release.

# Manager rules (1.8.4 Linked variations + branching)
- Project format changes additive only; never delete/overwrite existing project/version/key; protected plaintext forbidden.
- No network/paid/GPL; nothing in exposed-commands.json.
- PREP task MUST bump package.json/package-lock.json to 1.8.4.

# Manager decisions
- Prep = static only **plus mandatory version bump to 1.8.4**.
- Fold PQ8/debt notes into PREP report; not separate feature tasks.

## Manager notes
- Depends on the previous release so develop's version is never bumped past a release that has not published yet (release-auto reads the version from develop).
