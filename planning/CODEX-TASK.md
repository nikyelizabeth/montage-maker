# Task

Status: done
Id: PREP-project-notes
Release: project-notes
Lane: A
Model: sonnet
Agents: claude,cursor
Size: small
Overlap-ok: yes
Depends: QA-project-notes, R-release-mixer-v3, FIX-health-complexity-project-notes
Owns: package.json; package-lock.json (**only after manager names the runner version**); planning/reports/PREP-project-notes.md
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); inventing semver; publishing

Tests: static installer checks only

# Goal
Prep **project-notes**. Ask manager for runner `-Version`. Bump only after answer.

# Done when
Version bump after manager answer; PREP report committed.

# Manager notes
- Version: TBD-manager. Promote after mixer-v3 ships (order: Mixer then Notes).

# Manager 2026-11-23 (owner release order)
Version named: bump package.json and package-lock.json to 1.8.8 (after Mixer V3 = 1.8.7).
