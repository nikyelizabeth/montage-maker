# Task

Status: done
Id: PREP-1.7.2
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: QA-1.7.2, QA-1.7.2b, QA-1.7.2c
Owns: planning/reports/PREP-1.7.2.md; static installer/check notes only (version strings, notices, CODEC-LICENSING / DEPENDENCIES if still deps changed)
Must-not-touch: stable checkout/data; live install/uninstall; publishing; queues; docs/automation/exposed-commands.json
Tests: static installer checks only; typecheck if docs touched; no live install
Patent: distribution notices only

# Goal
Prep milestone 1.7.2: **static installer checks only** (NO live install/uninstall). Confirm notices/DEPENDENCIES cover any new licence-clean still deps; no GPL/Lensfun slipped in.

# Acceptance
- Static checklist complete in report; no live install performed by agents.
- Any new third-party licence recorded; proprietary-safe policy held.
- QA-1.7.2 is Result: done with no critical/high open.

# Done when
PREP report committed; static checks listed; ready for runner R-release.

# Manager rules (1.7.2 Image Studio)
- Non-destructive edits; originals never modified; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Metadata privacy: stripping/redacting EXIF/GPS on export is opt-in-clear and tested; protected profiles never leak plaintext to disk.
- RAW/codec libraries: MIT/BSD/Apache only (LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision (defer).
- No network calls; AI features only on user opt-in with local models (downloads only on opt-in).
- Large-image budget: memory/time budgets with tests; no UI freezes on the main thread.
- UI follows approved mockups' design intent; on-screen test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels.

# Manager decisions
- Prep = static only (permanent CURRENT-RULES).


## Runner 2026-11-22T00:38:52: held â€” agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

