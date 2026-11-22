## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-QA-1.7.2-ui)
Done: cp1 (design-tokens), cp2 (36 baselines refreshed), cp3
Next action: none; QA-1.7.2c re-runs the gate
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-QA-1.7.2-ui
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: QA-1.7.2b (partial)
Owns: src/renderer/src/components/image/ImageWorkspace.tsx; the token/CSS it uses; test/ui/baselines rows named below only if the change is deliberate; planning/reports/FIX-QA-1.7.2-ui.md
Must-not-touch: stable checkout/data; publishing; docs/automation/exposed-commands.json; unrelated baselines
Tests: typecheck; the design-tokens lint (qa:ui lint row); targeted qa:ui pages home/profile/dialog-command-search/browser; FULL npm test before the last commit (CSS/tokens rule)
Patent: n/a

# Goal
QA-1.7.2b (planning/reports/qa-ui-1.7.1.md, pr matrix: 731 checks, 692 pass, 34 fail, 5 untested, 1 blocking) blocks PREP-1.7.2.

# Checkpoints
1. HIGH (blocking): `design-tokens: raw colours / font sizes within allowlist` fails: `ImageWorkspace.tsx` 2 raw colours (allowed 0), the crop-guide inline style at about line 318 (`rgba(0,0,0,0.35)` box-shadow) and the `#6cf` fallback at about line 317. Move both to shared tokens / a CSS class (add a token if missing). Done when: the lint row passes and ImageWorkspace tests pass.
2. MEDIUM visual diffs, all in the top bar / header strip (home x243-885 y38-71, profile same, command-search dialog y38-532, browser-*-1920x1080@100 x31-1442 y88-262). Find the commit that changed it since the baselines (git log on the baselines and the studio bar), decide: deliberate change => refresh ONLY those rows and run `node planning/app/restore-baselines.mjs` afterwards; unintended => fix the code. Never refresh a baseline to make an unexplained diff pass. Done when: those pages pass in mirage/light/hc at 1366x768 and 1920x1080, 100 and 150.
3. Update STATE, commit.

# Manager decisions
- Then QA-1.7.2c (queue file 1400z2d) re-runs the full gate; PREP-1.7.2 waits for it.
