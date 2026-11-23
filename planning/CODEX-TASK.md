# Task

Status: done
Id: PREP-1.8.4b
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude,cursor
Size: small
Overlap-ok: yes
Depends: FIX-EXPRb-review, R-release-1.8.4, QA-1.8.4b
Owns: package.json; package-lock.json (**only after manager names the runner version**); planning/reports/PREP-1.8.4b.md; static installer/check notes only (version strings, notices, DEPENDENCIES if any new deps)
Must-not-touch: stable checkout/data; live install/uninstall; publishing; queues; docs/automation/exposed-commands.json; inventing a semver without manager answer
Tests: static installer checks only; typecheck if docs/version touched; no live install
Patent: distribution notices only

# Goal
Prep milestone **1.8.4b**. **Do not invent the version string.** In the PREP report, **ask the manager which runner `-Version` to use** (no free semver slot between 1.8.4 and 1.8.5 â€” precedent documented in RELEASE-MAP). Only after the manager answers, bump package.json/package-lock.json to that version. Static installer checks only (NO live install/uninstall). Confirm no GPL/FBX/AE-dialect/network features advertised if deferred; PQ-8 notes if refresh ran at activation.

# Acceptance
- Report explicitly asks (and later records) the manager-chosen version; no silent invent.
- After manager answer: `package.json` / `package-lock.json` version field matches that choice.
- Static checklist complete; no live install by agents.
- QA-1.8.4b is Result: done with no critical/high open.

# Done when
Version bump committed **only after manager names it**; PREP report committed; static checks listed; ready for runner R-release.

# Manager rules (1.8.4b 3D + node + expressions)
- Additive only; protected plaintext forbidden; no GPL/OBS/network claims for deferred items.
- Nothing in exposed-commands.json.
- **PREP must ask which version to use rather than inventing one.**

# Manager decisions
- Prep = static only + version bump **after** manager answer.
- Fold PQ8/debt notes into PREP report; not separate feature tasks.

## Manager notes
- Depends on the previous release so develop's version is never bumped past a release that has not published yet (release-auto reads the version from develop).

## Manager decision (runner version, 2026-11-22)
- Map row 1.8.4b ships with runner version **1.8.5** (1.8.4b had no free semver slot, so 3D = 1.8.5 and every later row moved up by one). Bump package.json AND package-lock.json to 1.8.5. The task Ids (PREP-1.8.4b, R-release-1.8.4b) stay as they are.

Manager 2026-11-23 02:22: QA-1.8.4b open HIGH = qa:ui "browser real OS clicks" driver row (fileOk=false), unrelated to 1.8.5 code and not re-runnable while the owner has paused the live app harness. Accepted as a known untested row for 1.8.5; release notes must say "Browser capture real-click check not re-run (harness paused)". Re-run when NO-APP-HARNESS is removed (follow-up QA-1.8.4c in queue-hold).
