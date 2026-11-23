# Task

Status: done
Id: PREP-1.8.3
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: R-release-1.8.2, QA-1.8.3
Owns: package.json; package-lock.json (version bump to **1.8.3** required); planning/reports/PREP-1.8.3.md; static installer/check notes only (version strings, notices, CODEC-LICENSING / DEPENDENCIES if whisper/fonts/translation deps changed)
Must-not-touch: stable checkout/data; live install/uninstall; publishing; queues; docs/automation/exposed-commands.json
Tests: static installer checks only; typecheck if docs/version touched; no live install
Patent: distribution notices only

# Goal
Prep milestone 1.8.3: **MUST bump package.json and package-lock.json version to 1.8.3 itself.** Static installer checks only (NO live install/uninstall). Confirm notices/DEPENDENCIES cover whisper/fonts; no GPL/paid/cloud translation advertised if deferred; protected STT honesty.

# Acceptance
- `package.json` / `package-lock.json` version field is **1.8.3** (not left at prior release).
- Static checklist complete in report; no live install by agents.
- QA-1.8.3 is Result: done with no critical/high open.

# Done when
Version bump committed; PREP report committed; static checks listed; ready for runner R-release.

# Manager rules (1.8.3 Captions / text / podcast / takes)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- User opt-in before network/model/font download; keys only in secure storage; no paid/GPL/AGPL deps.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Nothing added to docs/automation/exposed-commands.json.
- PREP task MUST bump package.json/package-lock.json to 1.8.3.

# Manager decisions
- Prep = static only **plus mandatory version bump to 1.8.3**.

## Manager notes
- Depends on the previous release so develop's version is never bumped past a release that has not published yet (release-auto reads the version from develop).
