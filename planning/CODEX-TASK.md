## STATE (updated 2026-11-22T14:50:00Z by cursor)
Last commit: (pending) UIREVIEW-STAB-live: PASS residue review (0 high/medium) (cursor)
Done: UIREVIEW-STAB-live (PASS 0 high/medium; report planning/reports/UIREVIEW-STAB-live.md)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): planning/reports/UIREVIEW-STAB-live.md; planning/CODEX-TASK.md; planning/CODEX-REPORT.md; planning/CODEX-LOG.md

# Task

Status: done
Id: UIREVIEW-STAB-live
Release: 1.7.4
Lane: B
Model: opus
Agents: claude-opus,cursor
Size: medium
Overlap-ok: yes
Depends: STAB-live-residue
Owns: planning/reports/UIREVIEW-STAB-live.md; FIX follow-up naming only (manager places)
Must-not-touch: product code (review-only); stable checkout/data; queues except naming FIX Ids; weakening baselines
Tests: read Live shots from STAB-live-residue; difference table required
Patent: none
Output: (pending commit)

# Goal
Independent UI review of Live residue: privacy notify-warn, templates help→`?`, browser honesty, help-index Chat link. Check usability + honesty, not only pixels.

# Acceptance
- Difference table + verdict; FIX Id if medium/high remain (one FIX round cap).
- Mirage + one other theme for touched screens.

# Done when
Review report committed; Status done.

# Manager rules (1.7.4 Stabilization)
- No new features, no new dependencies, no data-format changes (unless additive fix), no network calls.
- Real hardware checks only when planning/OWNER-PRESENT exists dated today; agents never create OWNER-PRESENT or QUIET.
- Test windows on desktops 2/3/4 only; nothing added to docs/automation/exposed-commands.json; decoy must not reach new channels.
- Do not weaken gates/baselines (health, qa:ui, decoy cap, no-plaintext tests).
- PREP task MUST bump package.json/package-lock.json to 1.7.4.
