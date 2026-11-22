# Task

Status: ready
Kind: release
Id: R-release-1.7.2
Release: 1.7.2
Version: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: PREP-1.7.2
Owns: (runner only) planning/release-result.md → planning/reports/R-release-1.7.2.md
Must-not-touch: agents never publish/push/tag by hand; never dist:stable; never change releases-repo visibility
Tests: enforced by release-auto.ps1
Patent: distribution follows PUBLIC-DISTRIBUTION / owner authorisation

# Goal
**(Draft only — runner executes.)** Ship private milestone 1.7.2 via `release-auto.ps1 -Version 1.7.2` after PREP. Never publish publicly unless planning/legal/PUBLIC-RELEASE-OK exists.

# Acceptance
- Runner copies planning/release-result.md to planning/reports/R-release-1.7.2.md.
- No unresolved critical/high data-loss, security, rendering, recording-loss, or plugin-security bugs.
- Agents do not run this task’s publish steps themselves.

# Done when
Runner completes release-auto for 1.7.2 and report exists (agents do not claim this themselves).

# Manager note
Keep in queue-hold until PREP lands (release-gate Depends policy). Mode: draft/private per owner SPEED + PUBLIC-DISTRIBUTION.

# Manager rules (1.7.2 Image Studio)
- Non-destructive edits; originals never modified; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Metadata privacy: stripping/redacting EXIF/GPS on export is opt-in-clear and tested; protected profiles never leak plaintext to disk.
- RAW/codec libraries: MIT/BSD/Apache only (LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision (defer).
- No network calls; AI features only on user opt-in with local models (downloads only on opt-in).
- Large-image budget: memory/time budgets with tests; no UI freezes on the main thread.
- UI follows approved mockups' design intent; on-screen test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels.
