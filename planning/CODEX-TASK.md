## STATE (updated 2026-11-22T14:30:00Z by cursor)
Last commit: cc88bd950 STAB-health-complexity-b: report, STATE, log; follow-up 1600a24 (Claude)
Done: UIREVIEW-STAB-image (PASS 0 high/medium; report planning/reports/UIREVIEW-STAB-image.md)
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none (commit owns only)

# Task

Status: done
Id: UIREVIEW-STAB-image
Release: 1.7.4
Lane: B
Model: opus
Agents: claude-opus,cursor
Size: medium
Overlap-ok: yes
Depends: STAB-image-residue
Owns: planning/reports/UIREVIEW-STAB-image.md; FIX follow-up file naming only (manager places)
Must-not-touch: product code (review-only); stable checkout/data; queues except naming FIX Ids; weakening baselines
Tests: read board/app shots from STAB-image-residue report; visual difference table required
Patent: none
Output: (filled after commit)

# Goal
Independent UI review of Image residue fixes: dialog layout, metadata honesty cues, creators polish leftovers. PASS only with 0 high; mediums follow review-loop cap (one FIX + re-review).

# Acceptance
- Difference table (element | expected | app | fixed/MISSING-with-reason).
- Verdict PASS/FAIL; FIX Id named if medium/high remain.
- Themes checked for touched screens (Mirage + Light or HC at minimum).

# Done when
Review report committed; Status done.

# Manager rules (1.7.4 Stabilization)
- No new features, no new dependencies, no data-format changes (unless additive fix), no network calls.
- Real hardware checks only when planning/OWNER-PRESENT exists dated today; agents never create OWNER-PRESENT or QUIET.
- Test windows on desktops 2/3/4 only; nothing added to docs/automation/exposed-commands.json; decoy must not reach new channels.
- Do not weaken gates/baselines (health, qa:ui, decoy cap, no-plaintext tests).
- PREP task MUST bump package.json/package-lock.json to 1.7.4.
